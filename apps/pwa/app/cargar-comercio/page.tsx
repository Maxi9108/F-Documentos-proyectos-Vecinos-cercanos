'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Comercio, Producto, NivelComercio, NIVELES_CONFIG, HorariosConfig } from '@/types/comercio';
import MapaSelectorWrapper from '@/components/MapaSelectorWrapper';
import SelectorAlcanceTerritorial from '@/components/SelectorAlcanceTerritorial';
import { guardarComercio, getComercios, supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  Store,
  MapPin,
  Phone,
  MessageSquare,
  Clock,
  ShoppingBag,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Tag,
  Loader2,
  Bike,
  Truck,
  Compass,
  AlertCircle,
  Crown,
  Award,
  Check,
  ShieldCheck,
  Calendar,
  Info,
  Lock,
  Globe,
  Mail,
  Eye,
  EyeOff,
  Search,
  Navigation,
  Upload,
  X,
} from 'lucide-react';
import { getCategorias } from '@/lib/categorias';
import { registrarEvento } from '@/lib/analytics';
import SelectorHorariosAvanzados from '@/components/SelectorHorariosAvanzados';
import InputWhatsAppConPais from '@/components/InputWhatsAppConPais';
import { obtenerHorariosConfigPorDefecto } from '@/lib/horarios';
import { hashPassword } from '@/lib/crypto';
import { subirImagenProducto } from '@/lib/subir-imagen';
import { construirEnlaceWhatsApp, abrirWhatsAppDirecto } from '@/lib/codigos-pais';

const SOPORTE_CARGA_EMAIL = 'lic.maxisanchez@gmail.com';
const SOPORTE_CARGA_WHATSAPP = '+54 9 11 6144-0296';
const SOPORTE_CARGA_WHATSAPP_URL = construirEnlaceWhatsApp(
  SOPORTE_CARGA_WHATSAPP,
  '¡Hola! Tengo un inconveniente al cargar mi comercio en NeoFaro y necesito ayuda.'
);
const SOPORTE_CARGA_MAILTO_URL = `mailto:${SOPORTE_CARGA_EMAIL}?subject=${encodeURIComponent(
  'Inconveniente al cargar mi comercio en NeoFaro'
)}`;

export function normalizarUrlWeb(url?: string): string | undefined {
  if (!url) return undefined;
  const clean = url.trim();
  if (!clean) return undefined;
  if (clean.startsWith('data:')) return clean;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(clean)) return clean;
  return `https://${clean}`;
}

export default function CargarComercioPage() {
  const router = useRouter();

  // Categorías dinámicas disponibles
  const [listaCategorias, setListaCategorias] = useState<string[]>([]);
  const [solicitaNuevaCategoria, setSolicitaNuevaCategoria] = useState(false);
  const [categoriaSolicitada, setCategoriaSolicitada] = useState('');

  // Estados del Comercio
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('Almacén');
  const [descripcion, setDescripcion] = useState('');
  const [direccion, setDireccion] = useState('');
  const [localidad, setLocalidad] = useState('');
  const [telefono, setTelefono] = useState('');
  const [whatsapp, setWhatsapp] = useState('');

  // Estados de búsqueda y geocodificación de dirección
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  const [sugerenciasDireccion, setSugerenciasDireccion] = useState<Array<{
    place_id: number;
    display_name: string;
    lat: string;
    lon: string;
    address?: {
      road?: string;
      house_number?: string;
      suburb?: string;
      neighbourhood?: string;
      city?: string;
      town?: string;
      state?: string;
    };
  }>>([]);
  const [mensajeDireccion, setMensajeDireccion] = useState<{ tipo: 'exito' | 'error' | 'info'; texto: string } | null>(null);
  const [ubicacionConfirmada, setUbicacionConfirmada] = useState(false);

  // Redes Sociales y Presencia Digital (Opcionales)
  const [sitioWeb, setSitioWeb] = useState('');
  const [instagram, setInstagram] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [facebook, setFacebook] = useState('');
  const [otrosLinks, setOtrosLinks] = useState('');

  // Horarios estructurados con soporte de trasnoche
  const [horariosConfig, setHorariosConfig] = useState<HorariosConfig>(obtenerHorariosConfigPorDefecto());
  const [resumenHorarios, setResumenHorarios] = useState('Lun a Vie: 08:30 a 20:30 hs | Sáb: 09:00 a 13:30 hs | Dom: Cerrado');
  const [estaAbierto, setEstaAbierto] = useState(true);

  // Credenciales exclusivas para administrar el comercio en /mi-comercio
  const [emailComercio, setEmailComercio] = useState('');
  const [passwordComercio, setPasswordComercio] = useState('');
  const [confirmarPasswordComercio, setConfirmarPasswordComercio] = useState('');
  const [mostrarPass, setMostrarPass] = useState(false);

  // Farmacia de Turno (rubro Farmacia)
  const [estaDeTurno, setEstaDeTurno] = useState(false);

  // Cerrado Momentáneamente (por inconveniente)
  const [cerradoMomentaneo, setCerradoMomentaneo] = useState(false);
  const [motivoCierreMomentaneo, setMotivoCierreMomentaneo] = useState('');

  // Modo Vacaciones
  const [enVacaciones, setEnVacaciones] = useState(false);
  const [vacacionesDesde, setVacacionesDesde] = useState('');
  const [vacacionesHasta, setVacacionesHasta] = useState('');
  const [mensajeVacaciones, setMensajeVacaciones] = useState('');

  useEffect(() => {
    const cats = getCategorias().map((c) => c.nombre);
    setListaCategorias(cats);
  }, []);

  // Modalidad de Atención y Zona de Entrega (delimitación con mapa, radio o puntos territoriales)
  const [tipoAtencion, setTipoAtencion] = useState<'local_fisico' | 'solo_envio' | 'ambos'>('local_fisico');
  const [radioKm, setRadioKm] = useState(3);
  const [coberturaPoligono, setCoberturaPoligono] = useState<[number, number][]>([]);
  const [zonaEnvioConfirmada, setZonaEnvioConfirmada] = useState(true);
  const [zonaEnvioDescripcion, setZonaEnvioDescripcion] = useState('');
  const [alcanceEnvio, setAlcanceEnvio] = useState<'radio' | 'poligono' | 'territorial'>('radio');
  const [enviosNacional, setEnviosNacional] = useState(false);
  const [enviosExterior, setEnviosExterior] = useState(false);
  const [alcanceInternacionalTipo, setAlcanceInternacionalTipo] = useState<'todo_el_mundo' | 'latinoamerica' | 'paises_especificos'>('paises_especificos');
  const [localidadesEnvio, setLocalidadesEnvio] = useState<string[]>([]);
  const [partidosEnvio, setPartidosEnvio] = useState<string[]>([]);
  const [provinciasEnvio, setProvinciasEnvio] = useState<string[]>([]);
  const [paisesEnvio, setPaisesEnvio] = useState<string[]>([]);

  // Coordenadas geográficas por defecto (centro de referencia)
  const [latitud, setLatitud] = useState(-34.6000);
  const [longitud, setLongitud] = useState(-58.4200);

  // Nivel / Membresía solicitada
  const [nivelSolicitado, setNivelSolicitado] = useState<NivelComercio>('standar');
  const nivelConfig = NIVELES_CONFIG[nivelSolicitado];
  const limiteProductos = nivelConfig.limiteProductos;
  const limiteOfertasDiarias = nivelConfig.limiteOfertasDiarias;
  const limiteOfertasSemanales = nivelConfig.limiteOfertasSemanales;

  // Sección de Catálogo
  const [deseaCatalogo, setDeseaCatalogo] = useState(false);
  const [productos, setProductos] = useState<Partial<Producto>[]>([
    {
      nombre: '',
      descripcion: '',
      precio: 0,
      es_oferta: false,
      tipo_oferta: 'semanal',
      precio_oferta: 0,
      imagen_url: '',
      categoria: '',
    },
  ]);

  // Estados de interfaz
  const [guardando, setGuardando] = useState(false);
  const [exito, setExito] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Geocodificación y búsqueda precisa de la dirección del comercio
  const ubicarEnMapa = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    const queryDir = direccion.trim();
    if (!queryDir || queryDir.length < 2) {
      setMensajeDireccion({ tipo: 'error', texto: 'Por favor escribe la calle y número de tu local.' });
      return;
    }

    setBuscandoDireccion(true);
    setMensajeDireccion(null);
    setSugerenciasDireccion([]);

    try {
      const termino = localidad.trim()
        ? `${queryDir}, ${localidad.trim()}, Argentina`
        : `${queryDir}, Argentina`;

      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        termino
      )}&limit=5&addressdetails=1`;

      const res = await fetch(url, {
        headers: { 'Accept-Language': 'es' },
      });

      if (!res.ok) throw new Error('Error en el servicio de mapas');
      const data = await res.json();

      if (!data || data.length === 0) {
        // Fallback: búsqueda directa por dirección
        const urlFb = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          queryDir
        )}&limit=5&addressdetails=1`;
        const resFb = await fetch(urlFb, { headers: { 'Accept-Language': 'es' } });
        const dataFb = resFb.ok ? await resFb.json() : [];

        if (dataFb && dataFb.length > 0) {
          procesarResultadosGeocodificacion(dataFb);
        } else {
          setMensajeDireccion({
            tipo: 'info',
            texto: 'No encontramos la dirección exacta en el mapa. Puedes arrastrar el marcador con el mouse o pulsar sobre el mapa para fijar tu local.',
          });
        }
      } else {
        procesarResultadosGeocodificacion(data);
      }
    } catch (err) {
      console.warn('[Geocoding] Error al buscar dirección:', err);
      setMensajeDireccion({
        tipo: 'error',
        texto: 'Hubo un inconveniente al consultar el mapa. Puedes posicionar el marcador manualmente.',
      });
    } finally {
      setBuscandoDireccion(false);
    }
  };

  const procesarResultadosGeocodificacion = (resultados: any[]) => {
    if (resultados.length === 1) {
      seleccionarSugerenciaDireccion(resultados[0]);
    } else {
      setSugerenciasDireccion(resultados);
      setMensajeDireccion({
        tipo: 'info',
        texto: `Se encontraron ${resultados.length} coincidencias. Selecciona la opción que corresponde a tu zona:`,
      });
    }
  };

  const seleccionarSugerenciaDireccion = (item: any) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    if (!isNaN(lat) && !isNaN(lon)) {
      setLatitud(lat);
      setLongitud(lon);
      setUbicacionConfirmada(true);

      if (item.address) {
        const calle = item.address.road || '';
        const num = item.address.house_number ? ` ${item.address.house_number}` : '';
        const barrio = item.address.neighbourhood || item.address.suburb || item.address.city || item.address.town || '';
        if (calle) {
          setDireccion(`${calle}${num}`.trim());
        } else if (item.display_name) {
          setDireccion(item.display_name.split(',')[0].trim());
        }
        if (barrio && !localidad) {
          setLocalidad(barrio);
        }
      }
      setSugerenciasDireccion([]);
      setMensajeDireccion({
        tipo: 'exito',
        texto: `Ubicación fijada con éxito: ${item.display_name.slice(0, 50)}...`,
      });
    }
  };

  const obtenerUbicacionGps = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setMensajeDireccion({ tipo: 'error', texto: 'Tu dispositivo o navegador no soporta geolocalización GPS.' });
      return;
    }

    setBuscandoDireccion(true);
    setMensajeDireccion({ tipo: 'info', texto: 'Obteniendo coordenadas GPS...' });

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitud(lat);
        setLongitud(lng);
        setUbicacionConfirmada(true);

        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`;
          const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
          if (res.ok) {
            const data = await res.json();
            if (data?.address) {
              const calle = data.address.road || '';
              const num = data.address.house_number ? ` ${data.address.house_number}` : '';
              const barrio = data.address.neighbourhood || data.address.suburb || data.address.city || data.address.town || '';
              if (calle) setDireccion(`${calle}${num}`.trim());
              if (barrio) setLocalidad(barrio);
            }
          }
        } catch (_) {}

        setMensajeDireccion({
          tipo: 'exito',
          texto: '✓ Ubicación GPS detectada y fijada en el mapa.',
        });
        setBuscandoDireccion(false);
      },
      (err) => {
        console.warn('[GPS] Error:', err);
        setMensajeDireccion({
          tipo: 'error',
          texto: 'No se pudo obtener la ubicación GPS. Puedes escribir tu dirección manualmente.',
        });
        setBuscandoDireccion(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Manejador del cambio de ubicación desde el mapa interactivo (clic o arrastre de pin)
  const handleUbicacionChange = (nuevaLat: number, nuevaLng: number, direccionSugerida?: string) => {
    setLatitud(nuevaLat);
    setLongitud(nuevaLng);
    setUbicacionConfirmada(true);
    if (direccionSugerida) {
      setDireccion(direccionSugerida);
      setMensajeDireccion({
        tipo: 'exito',
        texto: `✓ Marcador ajustado en: ${direccionSugerida.slice(0, 50)}...`,
      });
    }
  };

  // Cantidad de ofertas activas actualmente desglosadas por tipo
  const totalOfertasDiarias = productos.filter((p) => p.es_oferta && p.tipo_oferta === 'diaria').length;
  const totalOfertasSemanales = productos.filter((p) => p.es_oferta && p.tipo_oferta !== 'diaria').length;
  const totalOfertas = productos.filter((p) => p.es_oferta).length;

  // Agregar fila de producto al catálogo respetando el límite del nivel
  const agregarProducto = () => {
    if (productos.length >= limiteProductos) {
      setErrorMsg(
        `Has alcanzado el límite máximo de ${limiteProductos} productos para el nivel ${nivelConfig.nombre}. Puedes cambiar de nivel en el paso 3 si necesitas mayor capacidad.`
      );
      return;
    }

    setProductos([
      ...productos,
      {
        nombre: '',
        descripcion: '',
        precio: 0,
        es_oferta: false,
        tipo_oferta: 'semanal',
        precio_oferta: 0,
        imagen_url: '',
        categoria: '',
      },
    ]);
  };

  const [subiendoImgIdx, setSubiendoImgIdx] = useState<number | null>(null);

  const handleSubirImagenProducto = async (index: number, file?: File | null) => {
    if (!file) return;
    setSubiendoImgIdx(index);
    setErrorMsg(null);
    const res = await subirImagenProducto(file, 'catalogo');
    setSubiendoImgIdx(null);
    if (res.ok && res.url) {
      actualizarProducto(index, 'imagen_url', res.url);
    } else {
      setErrorMsg(res.error || 'No se pudo subir la imagen seleccionada.');
    }
  };

  // Alternar estado de oferta respetando los límites del nivel
  const toggleOferta = (index: number) => {
    const prodActual = productos[index];
    const nuevoEstado = !prodActual?.es_oferta;

    if (nuevoEstado) {
      if (limiteOfertasDiarias === 0 && limiteOfertasSemanales === 0) {
        setErrorMsg(
          'El nivel Standar no incluye ofertas destacadas (0 ofertas diarias y 0 semanales). Selecciona el nivel Premium o Gold en el paso 3 para publicar promociones barriales.'
        );
        return;
      }

      // Asignar tipo según disponibilidad
      const tipoSugerido: 'diaria' | 'semanal' =
        totalOfertasDiarias < limiteOfertasDiarias ? 'diaria' : 'semanal';

      if (
        tipoSugerido === 'semanal' &&
        totalOfertasSemanales >= limiteOfertasSemanales &&
        totalOfertasDiarias >= limiteOfertasDiarias
      ) {
        setErrorMsg(
          `Has alcanzado el límite de ofertas del nivel ${nivelConfig.nombre} (${limiteOfertasDiarias} diarias y ${limiteOfertasSemanales} semanales).`
        );
        return;
      }

      actualizarProducto(index, 'tipo_oferta', prodActual?.tipo_oferta || tipoSugerido);
    }

    actualizarProducto(index, 'es_oferta', nuevoEstado);
  };

  // Cambiar tipo de oferta entre diaria (24hs) y semanal (7 días)
  const cambiarTipoOferta = (index: number, tipo: 'diaria' | 'semanal') => {
    if (tipo === 'diaria' && totalOfertasDiarias >= limiteOfertasDiarias && productos[index]?.tipo_oferta !== 'diaria') {
      setErrorMsg(`Has alcanzado el límite de ${limiteOfertasDiarias} ofertas diarias para el nivel ${nivelConfig.nombre}.`);
      return;
    }
    if (tipo === 'semanal' && totalOfertasSemanales >= limiteOfertasSemanales && productos[index]?.tipo_oferta === 'diaria') {
      setErrorMsg(`Has alcanzado el límite de ${limiteOfertasSemanales} ofertas semanales para el nivel ${nivelConfig.nombre}.`);
      return;
    }
    actualizarProducto(index, 'tipo_oferta', tipo);
  };

  // Eliminar producto del catálogo
  const eliminarProducto = (index: number) => {
    setProductos(productos.filter((_, i) => i !== index));
  };

  // Modificar campo de un producto
  const actualizarProducto = (index: number, campo: keyof Producto, valor: any) => {
    const copia = [...productos];
    copia[index] = { ...copia[index], [campo]: valor };
    setProductos(copia);
  };

  // Envío del Formulario
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    let direccionFinal = direccion.trim();
    if (!direccionFinal) {
      if (tipoAtencion === 'solo_envio') {
        direccionFinal = localidad.trim() ? `Zona de reparto (${localidad.trim()})` : 'Zona de reparto / Despacho a domicilio';
      } else {
        setErrorMsg('Por favor ingresa la dirección de tu comercio y ubícalo en el mapa.');
        return;
      }
    }

    if (!nombre.trim()) {
      setErrorMsg('Por favor ingresa el nombre de tu comercio.');
      return;
    }

    if (!telefono.trim()) {
      setErrorMsg('El teléfono de contacto es obligatorio para que los vecinos y administradores puedan comunicarse.');
      return;
    }

    if (!emailComercio.trim() || !emailComercio.includes('@')) {
      setErrorMsg('El correo electrónico es obligatorio para la gestión y administración de tu comercio.');
      return;
    }

    if (!passwordComercio || passwordComercio.length < 4) {
      setErrorMsg('La contraseña de administración del comercio debe tener al menos 4 caracteres.');
      return;
    }

    if (passwordComercio !== confirmarPasswordComercio) {
      setErrorMsg('Las contraseñas no coinciden. Por favor confirma la contraseña exactamente igual.');
      return;
    }

    // SEGURIDAD: Verificar que el correo del comercio no esté ya registrado en el sistema
    const cleanEmailComercio = emailComercio.trim().toLowerCase();
    const comerciosExistentes = await getComercios();
    const yaExisteComercio = comerciosExistentes.some(
      (c) =>
        (c.email_comercio && c.email_comercio.trim().toLowerCase() === cleanEmailComercio) ||
        (c.email && c.email.trim().toLowerCase() === cleanEmailComercio)
    );
    if (yaExisteComercio) {
      setErrorMsg(
        `Ya existe un comercio registrado con el correo "${cleanEmailComercio}". Por motivos de seguridad, no está permitido registrar otro comercio con un correo existente ni modificar su contraseña desde el alta. Si ya registraste tu local, ingresa desde "Mi Comercio".`
      );
      return;
    }

    if (isSupabaseConfigured) {
      try {
        const { data: supaComercios } = await supabase
          .from('comercios')
          .select('id, nombre')
          .or(`email_comercio.ilike.${cleanEmailComercio},email.ilike.${cleanEmailComercio}`)
          .limit(1);
        if (supaComercios && supaComercios.length > 0) {
          setErrorMsg(
            `Ya existe un comercio registrado con el correo "${cleanEmailComercio}". Por motivos de seguridad, no está permitido registrar otro comercio con un correo existente ni modificar su contraseña desde el alta. Si ya registraste tu local, ingresa desde "Mi Comercio".`
          );
          return;
        }
      } catch (_) {}
    }

    if (tipoAtencion !== 'local_fisico') {
      if (coberturaPoligono.length > 0 && coberturaPoligono.length < 3) {
        setErrorMsg('El polígono de zona de reparto debe tener al menos 3 puntos para cerrar el área. Agrega más puntos y pulsa "Cerrar Zona", o selecciona "Radio en Kilómetros".');
        return;
      }
      if (radioKm <= 0 && (!coberturaPoligono || coberturaPoligono.length < 3)) {
        setErrorMsg('Por favor define un radio de entrega en kilómetros válido (mayor a 0).');
        return;
      }
    }

    setGuardando(true);

    const comercioId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `comercio-${Date.now()}`;

    const rubroFinal = solicitaNuevaCategoria && categoriaSolicitada.trim()
      ? categoriaSolicitada.trim()
      : rubro;

    // Formatear productos válidos si habilitó catálogo
    const productosValidos: Producto[] = deseaCatalogo
      ? productos
          .filter((p) => p.nombre && p.nombre.trim() !== '')
          .map((p, idx) => ({
            id: `prod-${comercioId}-${idx}`,
            comercio_id: comercioId,
            nombre: p.nombre!.trim(),
            descripcion: p.descripcion || '',
            precio: Number(p.precio) || 0,
            es_oferta: Boolean(p.es_oferta),
            tipo_oferta: p.es_oferta ? (p.tipo_oferta || 'semanal') : undefined,
            precio_oferta: p.es_oferta ? Number(p.precio_oferta) || undefined : undefined,
            descuento_porcentaje:
              p.es_oferta && p.precio && p.precio_oferta
                ? Math.round(((Number(p.precio) - Number(p.precio_oferta)) / Number(p.precio)) * 100)
                : undefined,
            imagen_url: normalizarUrlWeb(p.imagen_url) || 'https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=600&auto=format&fit=crop&q=80',
            categoria: p.categoria || rubroFinal,
            fecha_oferta: p.es_oferta ? new Date().toISOString().split('T')[0] : undefined,
            duracion_horas_oferta: p.es_oferta ? (p.tipo_oferta === 'diaria' ? 24 : 168) : undefined,
          }))
      : [];

    // Validar límites del nivel seleccionado antes de guardar
    if (deseaCatalogo && productosValidos.length > limiteProductos) {
      setErrorMsg(
        `Has ingresado ${productosValidos.length} productos, pero el nivel ${nivelConfig.nombre} solo permite hasta ${limiteProductos}. Reduce artículos o solicita un nivel superior.`
      );
      setGuardando(false);
      return;
    }

    const ofertasDiarias = productosValidos.filter((p) => p.es_oferta && p.tipo_oferta === 'diaria');
    const ofertasSemanales = productosValidos.filter((p) => p.es_oferta && p.tipo_oferta !== 'diaria');

    if (ofertasDiarias.length > limiteOfertasDiarias) {
      setErrorMsg(
        `Has marcado ${ofertasDiarias.length} ofertas diarias, pero el nivel ${nivelConfig.nombre} permite como máximo ${limiteOfertasDiarias} ofertas diarias.`
      );
      setGuardando(false);
      return;
    }

    if (ofertasSemanales.length > limiteOfertasSemanales) {
      setErrorMsg(
        `Has marcado ${ofertasSemanales.length} ofertas semanales, pero el nivel ${nivelConfig.nombre} permite como máximo ${limiteOfertasSemanales} ofertas semanales.`
      );
      setGuardando(false);
      return;
    }

    const hashedPassword = await hashPassword(passwordComercio.trim());

    // Registro nativo en Supabase Auth para vinculación inmediata
    let authUserId: string | undefined = undefined;
    if (isSupabaseConfigured && emailComercio.trim()) {
      const cleanMail = emailComercio.trim().toLowerCase();
      try {
        const { data: authData, error: authErr } = await supabase.auth.signUp({
          email: cleanMail,
          password: passwordComercio.trim(),
        });
        if (authData?.user) {
          authUserId = authData.user.id;
        } else if (authErr?.message?.toLowerCase().includes('already registered')) {
          // Si el usuario ya existe (ej. comerciante abriendo sucursal), intentar iniciar sesión
          const { data: loginData } = await supabase.auth.signInWithPassword({
            email: cleanMail,
            password: passwordComercio.trim(),
          });
          if (loginData?.user) {
            authUserId = loginData.user.id;
          }
        }
      } catch (eAuth) {
        console.warn('[CargarComercio] Supabase Auth vincular usuario:', eAuth);
      }
    }

    const nuevoComercio: Comercio = {
      id: comercioId,
      user_id: authUserId,
      nombre: nombre.trim(),
      rubro: rubroFinal,
      direccion: direccionFinal,
      localidad: localidad.trim() || undefined,
      telefono: telefono.trim(),
      whatsapp: whatsapp.trim() || undefined,
      descripcion: descripcion.trim(),
      horario: resumenHorarios,
      horarios_config: horariosConfig,
      email: emailComercio.trim().toLowerCase(),
      email_comercio: emailComercio.trim().toLowerCase(),
      sitio_web: normalizarUrlWeb(sitioWeb),
      instagram: instagram.trim() || undefined,
      tiktok: tiktok.trim() || undefined,
      facebook: facebook.trim() || undefined,
      otros_links: normalizarUrlWeb(otrosLinks),
      password_comercio: hashedPassword,
      fecha_ultima_modificacion_catalogo: deseaCatalogo && productosValidos.length > 0 ? new Date().toISOString() : undefined,
      esta_abierto: estaAbierto && !cerradoMomentaneo && !enVacaciones,
      latitud,
      longitud,

      tiene_catalogo: deseaCatalogo && productosValidos.length > 0,
      productos: productosValidos,
      tipo_atencion: tipoAtencion,
      radio_entrega_metros: tipoAtencion !== 'local_fisico' ? Math.round(radioKm * 1000) : 0,
      cobertura_poligono: tipoAtencion !== 'local_fisico' && coberturaPoligono.length >= 3 ? coberturaPoligono : undefined,
      zona_envio_descripcion: tipoAtencion !== 'local_fisico' ? zonaEnvioDescripcion.trim() : '',
      alcance_envio: tipoAtencion !== 'local_fisico' ? alcanceEnvio : undefined,
      envios_nacional: tipoAtencion !== 'local_fisico' ? enviosNacional : false,
      envios_exterior: tipoAtencion !== 'local_fisico' ? enviosExterior : false,
      zonas_entrega_detalle: tipoAtencion !== 'local_fisico' ? {
        localidades: localidadesEnvio,
        partidos: partidosEnvio,
        provincias: provinciasEnvio,
        paises: paisesEnvio,
        alcance_internacional: alcanceInternacionalTipo,
      } : undefined,
      // Estado de moderación previa: todo local nuevo ingresa en pendiente
      estado_aprobacion: 'pendiente',
      categoria_solicitada: solicitaNuevaCategoria && categoriaSolicitada.trim() ? categoriaSolicitada.trim() : undefined,
      fecha_solicitud: new Date().toISOString(),
      // Niveles y membresía
      nivel: 'standar', // Comienza en standar hasta que el administrador acepte la solicitud
      nivel_solicitado: nivelSolicitado,
      // Farmacia de Turno
      esta_de_turno: rubroFinal === 'Farmacia' ? estaDeTurno : false,
      fecha_turno: rubroFinal === 'Farmacia' && estaDeTurno ? new Date().toISOString().split('T')[0] : undefined,
      // Cierre momentáneo
      cerrado_momentaneo: cerradoMomentaneo,
      motivo_cierre_momentaneo: cerradoMomentaneo ? motivoCierreMomentaneo.trim() : undefined,
      // Vacaciones
      en_vacaciones: enVacaciones,
      vacaciones_desde: enVacaciones ? vacacionesDesde : undefined,
      vacaciones_hasta: enVacaciones ? vacacionesHasta : undefined,
      mensaje_vacaciones: enVacaciones ? mensajeVacaciones.trim() : undefined,
    };

    const res = await guardarComercio(nuevoComercio);

    setGuardando(false);

    if (res.success) {
      registrarEvento('solicitud_comercio', nuevoComercio.id, nuevoComercio.nombre, {
        rubro: rubroFinal,
        categoria_solicitada: nuevoComercio.categoria_solicitada,
        tipo_atencion: tipoAtencion,
        nivel_solicitado: nivelSolicitado,
      });
      setExito(true);
    } else {
      setErrorMsg(res.error || 'Ocurrió un error al registrar el comercio.');
    }
  };

  return (
    <main className="min-h-screen bg-black text-zinc-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Cabecera con retorno */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors bg-zinc-900 border border-zinc-800 px-3.5 py-2 rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al Mapa del Barrio
          </Link>

          <span className="text-xs font-medium px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            Registro de Comerciantes
          </span>
        </div>

        {/* Título */}
        <div className="p-6 rounded-3xl bg-gradient-to-r from-violet-950/40 via-zinc-900 to-zinc-950 border border-zinc-800">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-violet-600/30 mb-3">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Suma tu Comercio a NeoFaro
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Descubrí tu barrio, cerca y sin vueltas. Publica tu negocio en el mapa interactivo para que los vecinos encuentren tus productos, horarios de atención, ofertas especiales y puedan comunicarse por WhatsApp.
          </p>
        </div>

        {/* Cartel de Ayuda: ¿Inconvenientes al cargar tu comercio? */}
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-950/40 via-zinc-900/95 to-emerald-950/30 border border-amber-500/35 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0 text-amber-400">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-white">
                ¿Inconvenientes al cargar tu comercio?
              </h2>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Si tenés algún problema durante la carga o necesitás asistencia, escribinos directo por mail o WhatsApp y te ayudamos a publicarlo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={SOPORTE_CARGA_MAILTO_URL}
              className="flex-1 sm:flex-initial py-2 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors no-underline"
            >
              <Mail className="w-3.5 h-3.5 text-cyan-400" />
              <span>{SOPORTE_CARGA_EMAIL}</span>
            </a>
            <a
              href={SOPORTE_CARGA_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => abrirWhatsAppDirecto(e, SOPORTE_CARGA_WHATSAPP_URL)}
              className="flex-1 sm:flex-initial py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-emerald-950/50 no-underline"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp 11 6144-0296</span>
            </a>
          </div>
        </div>

        {/* Modal de Éxito al guardar */}
        {exito ? (
          <div className="p-8 rounded-3xl bg-zinc-900 border border-amber-500/40 text-center space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 mx-auto rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Clock className="w-8 h-8 animate-pulse" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-950/70 text-amber-300 border border-amber-800/70 mb-2">
                ⏳ Solicitud en proceso de moderación
              </span>
              <h2 className="text-2xl font-black text-white">¡Solicitud Enviada con Éxito!</h2>
            </div>
            <p className="text-sm text-zinc-300 max-w-md mx-auto leading-relaxed">
              Tu negocio <strong>{nombre}</strong> ha sido registrado. Para garantizar la calidad y veracidad del portal, un administrador corroborará los datos y activará la publicación en el mapa barrial a la brevedad.
            </p>

            {/* Resumen del Nivel Solicitado */}
            <div className="p-3.5 max-w-sm mx-auto rounded-2xl bg-zinc-950/90 border border-zinc-800 text-xs text-zinc-300 space-y-1 text-center">
              <span className="text-[11px] text-zinc-400 block">Nivel de Membresía Solicitado:</span>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-xs uppercase tracking-wide border">
                {nivelSolicitado === 'gold' ? (
                  <span className="text-amber-300 bg-amber-500/10 border-amber-500/30 flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-400" /> Nivel Gold
                  </span>
                ) : nivelSolicitado === 'premium' ? (
                  <span className="text-purple-300 bg-purple-500/10 border-purple-500/30 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-purple-400" /> Nivel Premium
                  </span>
                ) : (
                  <span className="text-zinc-300 bg-zinc-800 border-zinc-700 flex items-center gap-1">
                    <Store className="w-3.5 h-3.5 text-zinc-400" /> Nivel Standar
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                {limiteProductos} artículos en catálogo · {limiteOfertasDiarias} ofertas diarias · {limiteOfertasSemanales} ofertas semanales.
              </p>
            </div>

            {solicitaNuevaCategoria && categoriaSolicitada && (
              <div className="p-3 max-w-sm mx-auto rounded-2xl bg-zinc-950/80 border border-zinc-800 text-xs text-zinc-400">
                <span className="text-zinc-300 font-semibold block mb-0.5">Categoría solicitada:</span>
                &quot;{categoriaSolicitada}&quot; (será evaluada para sumarse a la lista oficial).
              </div>
            )}
            <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/"
                className="w-full sm:w-auto py-2.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-all shadow-lg"
              >
                Volver al Directorio y Mapa
              </Link>
              <button
                type="button"
                onClick={() => {
                  setNombre('');
                  setDescripcion('');
                  setSolicitaNuevaCategoria(false);
                  setCategoriaSolicitada('');
                  setExito(false);
                }}
                className="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-xs transition-colors cursor-pointer"
              >
                Cargar otro comercio
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {errorMsg && (
              <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800 text-rose-200 text-xs space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                <div className="pt-2 border-t border-rose-800/50 flex flex-wrap items-center gap-2 text-[11px] text-rose-200/90">
                  <span>¿Seguís con inconvenientes al cargar tu comercio?</span>
                  <a
                    href={SOPORTE_CARGA_MAILTO_URL}
                    className="underline font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    Enviar mail ({SOPORTE_CARGA_EMAIL})
                  </a>
                  <span className="text-rose-500">•</span>
                  <a
                    href={SOPORTE_CARGA_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => abrirWhatsAppDirecto(e, SOPORTE_CARGA_WHATSAPP_URL)}
                    className="underline font-semibold text-emerald-300 hover:text-emerald-200"
                  >
                    Escribir por WhatsApp (11 6144-0296)
                  </a>
                </div>
              </div>
            )}

            {/* SECCIÓN 1: Identificación, Ubicación y Modalidad del Comercio */}
            <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Store className="w-4 h-4 text-indigo-400" />
                    1. Datos Básicos, Ubicación y Modalidad *
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Ingresa el nombre, rubro, dirección y tipo de comercio. En el mapa podrás ubicar la entrada exacta y delimitar el radio de envíos.
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 w-fit">
                  Paso 1 de 4
                </span>
              </div>

              {/* 1. Nombre del Comercio */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5 flex items-center justify-between">
                  <span>Nombre del Comercio *</span>
                  <span className="text-[10px] text-zinc-500 font-normal">Identificación</span>
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Panadería San Antonio o Reparto de Agua Los Andes"
                  className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                />
              </div>

              {/* 2. Rubro / Categoría */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-zinc-300">
                    Rubro / Categoría *
                  </label>
                  <button
                    type="button"
                    onClick={() => setSolicitaNuevaCategoria(!solicitaNuevaCategoria)}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
                  >
                    {solicitaNuevaCategoria ? 'Elegir de la lista' : '¿No figura tu rubro?'}
                  </button>
                </div>

                {!solicitaNuevaCategoria ? (
                  <select
                    value={rubro}
                    onChange={(e) => {
                      if (e.target.value === '__solicitar_nueva__') {
                        setSolicitaNuevaCategoria(true);
                      } else {
                        setRubro(e.target.value);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                  >
                    {listaCategorias.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                    <option value="__solicitar_nueva__">➕ Solicitar otra categoría...</option>
                  </select>
                ) : (
                  <div className="space-y-1.5 animate-in fade-in duration-200">
                    <input
                      type="text"
                      required
                      value={categoriaSolicitada}
                      onChange={(e) => setCategoriaSolicitada(e.target.value)}
                      placeholder="Ej. Reparación de Celulares, Imprenta, Herrería..."
                      className="w-full px-3.5 py-2.5 bg-zinc-950 border border-indigo-500/50 rounded-xl text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                    />
                    <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-indigo-400 shrink-0" />
                      El administrador revisará esta categoría y la sumará al directorio oficial.
                    </p>
                  </div>
                )}

                {/* Casilla especial para Farmacias: ¿Está de Turno? */}
                {(rubro === 'Farmacia' || (solicitaNuevaCategoria && categoriaSolicitada.toLowerCase().includes('farmacia'))) && (
                  <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/40 flex items-center justify-between gap-2 mt-2">
                    <div>
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        ¿Farmacia de Turno 24hs?
                      </span>
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        Activa esta opción si tu farmacia cubre guardia nocturna hoy.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEstaDeTurno(!estaDeTurno)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        estaDeTurno
                          ? 'bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/30'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                      }`}
                    >
                      {estaDeTurno ? '● DE TURNO HOY' : '○ Turno regular'}
                    </button>
                  </div>
                )}
              </div>

              {/* 3. Dirección Comercial (debajo de rubro) */}
              <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5 flex items-center justify-between">
                      <span>Dirección del Local (Calle y número) *</span>
                      <span className="text-[10px] text-zinc-500 font-normal">Paso prioritario</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={direccion}
                      onChange={(e) => setDireccion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          ubicarEnMapa();
                        }
                      }}
                      placeholder="Ej. Av. Rivadavia 5420 o Mitre 845"
                      className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Localidad / Barrio
                    </label>
                    <input
                      type="text"
                      value={localidad}
                      onChange={(e) => setLocalidad(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          ubicarEnMapa();
                        }
                      }}
                      placeholder="Ej. Caballito, Quilmes, San Isidro..."
                      className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Botones de Acción de Ubicación */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={ubicarEnMapa}
                    disabled={buscandoDireccion}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-all shadow-md shadow-indigo-950/50 flex items-center gap-2 cursor-pointer"
                  >
                    {buscandoDireccion ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Ubicando en mapa...
                      </>
                    ) : (
                      <>
                        <Navigation className="w-3.5 h-3.5" />
                        Ubicar en el Mapa
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={obtenerUbicacionGps}
                    disabled={buscandoDireccion}
                    className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 font-medium text-xs rounded-xl border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-cyan-400" />
                    Usar mi ubicación GPS
                  </button>

                  {ubicacionConfirmada && (
                    <span className="text-[11px] text-zinc-400 font-mono ml-auto hidden sm:inline">
                      📍 {latitud.toFixed(4)}, {longitud.toFixed(4)}
                    </span>
                  )}
                </div>

                {/* Mensaje de estado de la geocodificación */}
                {mensajeDireccion && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-center gap-2 animate-in fade-in duration-200 ${
                      mensajeDireccion.tipo === 'exito'
                        ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                        : mensajeDireccion.tipo === 'error'
                        ? 'bg-rose-950/40 border-rose-800 text-rose-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    {mensajeDireccion.tipo === 'exito' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : mensajeDireccion.tipo === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : (
                      <Info className="w-4 h-4 text-cyan-400 shrink-0" />
                    )}
                    <span>{mensajeDireccion.texto}</span>
                  </div>
                )}

                {/* Desplegable de Sugerencias Nominatim */}
                {sugerenciasDireccion.length > 0 && (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-2 space-y-1 shadow-xl">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider px-2 block pt-1">
                      Selecciona tu dirección exacta:
                    </span>
                    {sugerenciasDireccion.map((sug) => (
                      <button
                        key={sug.place_id}
                        type="button"
                        onClick={() => seleccionarSugerenciaDireccion(sug)}
                        className="w-full text-left p-2.5 hover:bg-zinc-900 rounded-xl transition-colors flex items-start gap-2 text-xs text-zinc-200 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                        <span className="leading-snug">{sug.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. UN SOLO MAPA INTERACTIVO (debajo de dirección para ubicar y confirmar) */}
              <div className="pt-2 border-t border-zinc-800/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      Ubicación en el Mapa en Tiempo Real
                    </span>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Ubica la entrada exacta de tu local moviendo el marcador o haciendo clic. Luego confirma la ubicación.
                    </p>
                  </div>
                  <span className="text-[11px] text-zinc-400 font-mono">
                    Cartografía en Español
                  </span>
                </div>

                <MapaSelectorWrapper
                  latitud={latitud}
                  longitud={longitud}
                  direccionTexto={direccion}
                  onUbicacionChange={handleUbicacionChange}
                  radioEntregaMetros={Math.round(radioKm * 1000)}
                  mostrarRadio={tipoAtencion !== 'local_fisico'}
                  onRadioChange={(metros) => setRadioKm(Math.round((metros / 1000) * 10) / 10)}
                  ocultarBuscador={true}
                  poligono={coberturaPoligono}
                  onPoligonoChange={setCoberturaPoligono}
                  modoZona={alcanceEnvio === 'poligono' ? 'poligono' : 'radio'}
                  onModoZonaChange={(modo) => setAlcanceEnvio(modo)}
                />

                {/* Barra de Confirmación de Ubicación */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                  <div className="flex items-center gap-2">
                    {ubicacionConfirmada ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ubicación Confirmada (📍 {latitud.toFixed(4)}, {longitud.toFixed(4)})
                      </span>
                    ) : (
                      <span className="text-xs text-amber-300 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Verifica el pin en el mapa y confirma tu ubicación para definir la modalidad
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setUbicacionConfirmada(true);
                      if (!mensajeDireccion) {
                        setMensajeDireccion({
                          tipo: 'exito',
                          texto: '✓ Ubicación confirmada. Ahora selecciona tu modalidad de atención debajo.',
                        });
                      }
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5 ${
                      ubicacionConfirmada
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/50'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    {ubicacionConfirmada ? 'Reconfirmar Ubicación' : 'Confirmar Ubicación en el Mapa'}
                  </button>
                </div>
              </div>

              {/* 5. MODALIDAD DE ATENCIÓN (Aparece una vez confirmada la ubicación debajo del mapa) */}
              {ubicacionConfirmada ? (
                <div className="space-y-4 pt-4 border-t border-zinc-800 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <label className="block text-xs font-bold text-white uppercase tracking-wider mb-0.5">
                        Modalidad de Atención del Comercio *
                      </label>
                      <p className="text-[11px] text-zinc-400">
                        Indica si recibes clientes en el local, si haces repartos a domicilio o ambos.
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit">
                      ✓ Ubicación fijada en el mapa
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTipoAtencion('local_fisico')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        tipoAtencion === 'local_fisico'
                          ? 'bg-indigo-950/70 border-indigo-500 text-white shadow-md shadow-indigo-950/50 ring-1 ring-indigo-500/40'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-indigo-400" />
                        <span className="text-xs font-bold">Local Físico</span>
                      </div>
                      <span className="text-[11px] text-zinc-500 leading-tight">
                        Atención presencial en local a la calle
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTipoAtencion('solo_envio')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        tipoAtencion === 'solo_envio'
                          ? 'bg-indigo-950/70 border-indigo-500 text-white shadow-md shadow-indigo-950/50 ring-1 ring-indigo-500/40'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Bike className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-bold">Solo a Domicilio</span>
                      </div>
                      <span className="text-[11px] text-zinc-500 leading-tight">
                        Reparto exclusivo / Sin atención al público
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTipoAtencion('ambos')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        tipoAtencion === 'ambos'
                          ? 'bg-indigo-950/70 border-indigo-500 text-white shadow-md shadow-indigo-950/50 ring-1 ring-indigo-500/40'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Truck className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-bold">Ambos (Local y Delivery)</span>
                      </div>
                      <span className="text-[11px] text-zinc-500 leading-tight">
                        Atención en local y envíos por radio
                      </span>
                    </button>
                  </div>

                  {tipoAtencion !== 'local_fisico' && (
                    <div className="space-y-4 pt-1 animate-in fade-in duration-200">
                      <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/30 flex items-center gap-2 text-xs text-cyan-300">
                        <Bike className="w-4 h-4 shrink-0 text-cyan-400" />
                        <span>
                          El radio circular o polígono con puntos de tu zona de entrega inmediata se ajusta en los controles situados <strong>arriba del mapa</strong>.
                        </span>
                      </div>

                      {/* Configuración de Envíos a Localidades, Partidos, Provincias, País o Exterior */}
                      <SelectorAlcanceTerritorial
                        localidades={localidadesEnvio}
                        partidos={partidosEnvio}
                        provincias={provinciasEnvio}
                        enviosNacional={enviosNacional}
                        enviosExterior={enviosExterior}
                        alcanceInternacionalTipo={alcanceInternacionalTipo}
                        paises={paisesEnvio}
                        onChange={(nuevo) => {
                          setLocalidadesEnvio(nuevo.localidades);
                          setPartidosEnvio(nuevo.partidos);
                          setProvinciasEnvio(nuevo.provincias);
                          setEnviosNacional(nuevo.enviosNacional);
                          setEnviosExterior(nuevo.enviosExterior);
                          if (nuevo.alcanceInternacionalTipo) {
                            setAlcanceInternacionalTipo(nuevo.alcanceInternacionalTipo);
                          }
                          setPaisesEnvio(nuevo.paises);
                          if (nuevo.descripcionGenerada) {
                            setZonaEnvioDescripcion(nuevo.descripcionGenerada);
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 text-xs text-zinc-400 flex items-center gap-2.5">
                  <Info className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>
                    Confirma tu ubicación en el mapa de arriba para seleccionar tu modalidad de atención (local presencial o envíos a domicilio con radio de cobertura).
                  </span>
                </div>
              )}
            </div>

            {/* SECCIÓN 2: Contacto, Presencia Digital y Gestión */}
            <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Phone className="w-4 h-4 text-cyan-400" />
                    2. Contacto, Redes y Administración del Local *
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Canales de comunicación para tus clientes y credenciales de acceso para gestionar tu negocio.
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 w-fit">
                  Paso 2 de 4
                </span>
              </div>

              {/* Teléfono y WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Teléfono de contacto * <span className="text-[10px] text-indigo-400 font-bold uppercase">(Obligatorio • Solo Administradores)</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input
                      type="text"
                      required
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="+54 11 4000-0000"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Privado: lo verán únicamente los administradores en caso de necesitar comunicarse con el comercio.
                  </p>
                </div>

                <div className="sm:col-span-1">
                  <InputWhatsAppConPais
                    value={whatsapp}
                    onChange={setWhatsapp}
                    label="WhatsApp para clientes (Opcional)"
                    placeholder="Ej: 9 11 5000-0000"
                  />
                </div>
              </div>

              {/* Descripción o reseña para los vecinos */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Descripción o reseña para los vecinos
                </label>
                <textarea
                  rows={2}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Cuenta a qué se dedica tu comercio, especialidades o historia..."
                  className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
                />
              </div>


              {/* Presencia Digital & Redes Sociales (Opcionales) */}
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-indigo-400" />
                  Presencia Digital & Redes Sociales (Opcionales)
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Página Web Oficial
                    </label>
                    <input
                      type="text"
                      inputMode="url"
                      value={sitioWeb}
                      onChange={(e) => setSitioWeb(e.target.value)}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(val)) {
                          setSitioWeb(`https://${val}`);
                        }
                      }}
                      placeholder="www.tucomercio.com o https://..."
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Instagram
                    </label>
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@comercio o enlace"
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      TikTok
                    </label>
                    <input
                      type="text"
                      value={tiktok}
                      onChange={(e) => setTiktok(e.target.value)}
                      placeholder="@comercio o enlace"
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Facebook
                    </label>
                    <input
                      type="text"
                      value={facebook}
                      onChange={(e) => setFacebook(e.target.value)}
                      placeholder="facebook.com/tucomercio"
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Otros Enlaces (PedidosYa, Tienda Online, LinkedIn, etc.)
                    </label>
                    <input
                      type="text"
                      inputMode="url"
                      value={otrosLinks}
                      onChange={(e) => setOtrosLinks(e.target.value)}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(val)) {
                          setOtrosLinks(`https://${val}`);
                        }
                      }}
                      placeholder="www.tuenlace.com o https://..."
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Sección de Horarios de Atención con Selector Avanzado */}
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  Días y Horarios de Atención (Soporta Bares y Trasnoche)
                </label>

                <SelectorHorariosAvanzados
                  value={horariosConfig}
                  onChange={(nuevoConf, resumen) => {
                    setHorariosConfig(nuevoConf);
                    setResumenHorarios(resumen);
                  }}
                />
              </div>

              {/* Credenciales de Acceso para el Comerciante */}
              <div className="p-4 rounded-2xl bg-zinc-950/90 border border-violet-500/40 space-y-3 shadow-lg shadow-violet-950/20">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-cyan-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">
                      Credenciales de Gestión (Portal Mi Comercio)
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      Con estos datos podrás iniciar sesión en el portal para modificar tu negocio y ver estadísticas.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Correo Electrónico de Gestión *
                    </label>
                    <input
                      type="email"
                      required
                      value={emailComercio}
                      onChange={(e) => setEmailComercio(e.target.value)}
                      placeholder="tucorreo@comercio.com"
                      className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1 flex items-center justify-between">
                      <span>Contraseña de Acceso *</span>
                      <button
                        type="button"
                        onClick={() => setMostrarPass(!mostrarPass)}
                        className="text-zinc-400 hover:text-white inline-flex items-center gap-1 text-[10px]"
                      >
                        {mostrarPass ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{mostrarPass ? 'Ocultar' : 'Ver'}</span>
                      </button>
                    </label>
                    <input
                      type={mostrarPass ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={passwordComercio}
                      onChange={(e) => setPasswordComercio(e.target.value)}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      Confirmar Contraseña *
                    </label>
                    <input
                      type={mostrarPass ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={confirmarPasswordComercio}
                      onChange={(e) => setConfirmarPasswordComercio(e.target.value)}
                      placeholder="Repite la contraseña"
                      className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    />
                  </div>
                </div>
              </div>

              {/* Estado Operativo Inicial (Abierto, Cerrado momentáneamente, Vacaciones) */}
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                <label className="block text-xs font-semibold text-zinc-300">
                  Estado de Atención Inicial
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEstaAbierto(true);
                      setCerradoMomentaneo(false);
                      setEnVacaciones(false);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      estaAbierto && !cerradoMomentaneo && !enVacaciones
                        ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Abierto Normal
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCerradoMomentaneo(true);
                      setEnVacaciones(false);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      cerradoMomentaneo
                        ? 'bg-amber-950/60 border-amber-800 text-amber-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    Cerrado Momentáneo
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEnVacaciones(true);
                      setCerradoMomentaneo(false);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      enVacaciones
                        ? 'bg-indigo-950/60 border-indigo-800 text-indigo-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    Por Vacaciones
                  </button>
                </div>

                {cerradoMomentaneo && (
                  <div className="pt-2 border-t border-zinc-900">
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Motivo del cierre momentáneo (opcional)
                    </label>
                    <input
                      type="text"
                      value={motivoCierreMomentaneo}
                      onChange={(e) => setMotivoCierreMomentaneo(e.target.value)}
                      placeholder="Ej. Cerrado momentáneamente por corte de luz o reposición"
                      className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white"
                    />
                  </div>
                )}

                {enVacaciones && (
                  <div className="pt-2 border-t border-zinc-900 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Fecha de regreso estimada</label>
                      <input
                        type="date"
                        value={vacacionesHasta}
                        onChange={(e) => setVacacionesHasta(e.target.value)}
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Mensaje para tus vecinos</label>
                      <input
                        type="text"
                        value={mensajeVacaciones}
                        onChange={(e) => setMensajeVacaciones(e.target.value)}
                        placeholder="Ej. ¡Volvemos con todo el 1ro de Febrero!"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

              {/* SECCIÓN 3: Nivel y Plan de Membresía */}
            <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-400" />
                    3. Selecciona el Nivel de tu Comercio *
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Elige el plan que mejor se adapte a tus necesidades. Durante el lanzamiento todos los planes son 100% bonificados hasta el 31 de diciembre.
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 w-fit">
                  Paso 3 de 4
                </span>
              </div>

              {/* Banner de Promoción Lanzamiento Gratuito */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/80 via-teal-950/60 to-cyan-950/80 border border-emerald-500/50 flex items-start gap-3 text-xs text-emerald-200">
                <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <strong className="text-white text-sm block">🎉 ¡Todos los planes son 100% GRATIS hasta el 31 de Diciembre!</strong>
                  <p className="text-emerald-300 leading-relaxed">
                    Durante la etapa de lanzamiento e impulso barrial, todos los comercios disfrutan de acceso libre a cualquiera de las membresías sin costo alguno. La fecha de vencimiento es hasta el <strong>31 de diciembre</strong>; luego, el <strong>01 de enero de 2027</strong> se publicarán los precios oficiales y deberán renovar su membresía evaluando el rendimiento de su local.
                  </p>
                </div>
              </div>

              {/* Tarjetas de Selección de Niveles */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
                {/* PLAN STANDAR */}
                <div
                  onClick={() => setNivelSolicitado('standar')}
                  className={`relative p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    nivelSolicitado === 'standar'
                      ? 'bg-zinc-900 border-zinc-500 ring-2 ring-zinc-500/30 shadow-lg'
                      : 'bg-zinc-950/70 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900/50'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                        Nivel Base Comunitario
                      </span>
                      {nivelSolicitado === 'standar' && (
                        <div className="w-5 h-5 rounded-full bg-zinc-200 text-black flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-lg font-black text-white">Standar</h3>
                        <span className="text-xs font-black text-emerald-400">Gratis Siempre</span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">Para negocios de catálogo esencial.</p>
                    </div>
                    <ul className="space-y-2 text-xs text-zinc-300 pt-2 border-t border-zinc-800/80">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Catálogo de hasta <strong>10 artículos</strong></span>
                      </li>
                      <li className="flex items-center gap-2 text-zinc-500">
                        <span className="w-3.5 h-3.5 text-center shrink-0">✕</span>
                        <span>Sin ofertas destacadas (0 diarias / 0 semanales)</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Ficha y ubicación en el mapa</span>
                      </li>
                      <li className="flex items-center gap-2 text-zinc-400">
                        <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span>Permanente (sin costo)</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* PLAN PREMIUM */}
                <div
                  onClick={() => setNivelSolicitado('premium')}
                  className={`relative p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    nivelSolicitado === 'premium'
                      ? 'bg-purple-950/30 border-purple-500 ring-2 ring-purple-500/30 shadow-xl shadow-purple-950/50'
                      : 'bg-zinc-950/70 border-zinc-800/80 hover:border-purple-800/50 hover:bg-zinc-900/50'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-purple-400" />
                        100% Bonificado
                      </span>
                      {nivelSolicitado === 'premium' && (
                        <div className="w-5 h-5 rounded-full bg-purple-500 text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-lg font-black text-white flex items-center gap-1.5">
                          Premium
                          <Award className="w-4 h-4 text-purple-400" />
                        </h3>
                        <span className="text-xs font-black text-purple-300">Gratis hasta 31 Dic</span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">Mayor variedad y descuentos barriales.</p>
                    </div>
                    <ul className="space-y-2 text-xs text-zinc-300 pt-2 border-t border-zinc-800/80">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                        <span>Catálogo de hasta <strong>30 artículos</strong></span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Hasta <strong>2 ofertas diarias</strong> y <strong>5 semanales</strong></span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                        <span>Insignia Premium en el directorio</span>
                      </li>
                      <li className="flex items-center gap-2 text-purple-300 font-semibold">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Bonificado hasta 31 Dic (Renovación 01/01/2027)</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* PLAN GOLD */}
                <div
                  onClick={() => setNivelSolicitado('gold')}
                  className={`relative p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    nivelSolicitado === 'gold'
                      ? 'bg-amber-950/30 border-amber-500 ring-2 ring-amber-500/40 shadow-xl shadow-amber-950/60'
                      : 'bg-zinc-950/70 border-zinc-800/80 hover:border-amber-700/50 hover:bg-zinc-900/50'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                        <Crown className="w-3 h-3 text-amber-400" />
                        Máxima Visibilidad • Bonificado
                      </span>
                      {nivelSolicitado === 'gold' && (
                        <div className="w-5 h-5 rounded-full bg-amber-500 text-black flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-lg font-black text-white flex items-center gap-1.5">
                          Gold
                          <Crown className="w-4 h-4 text-amber-400" />
                        </h3>
                        <span className="text-xs font-black text-amber-400">Gratis hasta 31 Dic</span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">Para comercios líderes del barrio.</p>
                    </div>
                    <ul className="space-y-2 text-xs text-zinc-300 pt-2 border-t border-zinc-800/80">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Catálogo completo hasta <strong>45 productos</strong></span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Hasta <strong>5 ofertas diarias</strong> y <strong>10 semanales</strong></span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Insignia Gold destacada en mapa y lista</span>
                      </li>
                      <li className="flex items-center gap-2 text-amber-300 font-semibold">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Bonificado hasta 31 Dic (Renovación 01/01/2027)</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Mensaje Aclaratorio de Renovación y Aprobación */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="text-white">Condición de membresía:</strong> La fecha de vencimiento bonificada rige hasta el 31 de diciembre. Luego, el 01 de enero de 2027 se publicarán los precios oficiales y cada comercio deberá evaluar y renovar su membresía según sus necesidades y resultados.
                </p>
              </div>
            </div>



            {/* SECCIÓN 4: Catálogo Digital de Productos y Ofertas */}
            <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-amber-400" />
                      4. Catálogo y Ofertas (Opcional)
                    </h2>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300">
                      Nivel {nivelConfig.nombre}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Permitido para {nivelConfig.nombre}: hasta <strong>{limiteProductos} productos</strong>, <strong>{limiteOfertasDiarias} ofertas diarias</strong> y <strong>{limiteOfertasSemanales} ofertas semanales</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDeseaCatalogo(!deseaCatalogo)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    deseaCatalogo
                      ? 'bg-amber-500 text-black border-amber-400 font-bold'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                  }`}
                >
                  {deseaCatalogo ? 'Catálogo Habilitado' : 'Sin Catálogo por ahora'}
                </button>
              </div>

              {deseaCatalogo && (
                <div className="space-y-4 pt-2">
                  {/* Barra de progreso de cupos del plan */}
                  <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-400">Cupo de Artículos:</span>
                      <span className={`font-bold font-mono px-2 py-0.5 rounded-lg border ${
                        productos.length >= limiteProductos
                          ? 'bg-rose-950/60 text-rose-300 border-rose-800/60'
                          : 'bg-zinc-900 text-zinc-200 border-zinc-700'
                      }`}>
                        {productos.length} / {limiteProductos}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-zinc-400">Ofertas Diarias (24h):</span>
                      <span className={`font-bold font-mono px-2 py-0.5 rounded-lg border ${
                        limiteOfertasDiarias === 0
                          ? 'bg-zinc-900 text-zinc-500 border-zinc-800'
                          : totalOfertasDiarias >= limiteOfertasDiarias
                          ? 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                          : 'bg-zinc-900 text-zinc-200 border-zinc-700'
                      }`}>
                        {totalOfertasDiarias} / {limiteOfertasDiarias}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-zinc-400">Ofertas Semanales (7d):</span>
                      <span className={`font-bold font-mono px-2 py-0.5 rounded-lg border ${
                        limiteOfertasSemanales === 0
                          ? 'bg-zinc-900 text-zinc-500 border-zinc-800'
                          : totalOfertasSemanales >= limiteOfertasSemanales
                          ? 'bg-purple-950/60 text-purple-300 border-purple-800/60'
                          : 'bg-zinc-900 text-zinc-200 border-zinc-700'
                      }`}>
                        {totalOfertasSemanales} / {limiteOfertasSemanales}
                      </span>
                    </div>
                  </div>

                  {productos.map((prod, index) => (
                    <div
                      key={index}
                      className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3 relative group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-400">
                          Producto #{index + 1}
                        </span>
                        {productos.length > 1 && (
                          <button
                            type="button"
                            onClick={() => eliminarProducto(index)}
                            className="p-1 text-zinc-500 hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Nombre del Producto
                          </label>
                          <input
                            type="text"
                            value={prod.nombre || ''}
                            onChange={(e) => actualizarProducto(index, 'nombre', e.target.value)}
                            placeholder="Ej. Medialunas de manteca x 12"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Precio Regular ($)
                          </label>
                          <input
                            type="number"
                            value={prod.precio || ''}
                            onChange={(e) => actualizarProducto(index, 'precio', e.target.value)}
                            placeholder="8000"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="block text-[11px] text-zinc-400">
                            Imagen del Producto (Subir foto o pegar URL)
                          </label>
                          <div className="flex items-center gap-2">
                            <label className="flex-1 px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                              {subiendoImgIdx === index ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                                  <span>Subiendo foto...</span>
                                </>
                              ) : (
                                <>
                                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>Subir desde celular / PC</span>
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={subiendoImgIdx === index}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleSubirImagenProducto(index, f);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>
                            {prod.imagen_url && (
                              <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-zinc-700 shrink-0 bg-zinc-900">
                                <img
                                  src={prod.imagen_url}
                                  alt="Vista previa"
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => actualizarProducto(index, 'imagen_url', '')}
                                  title="Quitar foto"
                                  className="absolute inset-0 bg-black/60 opacity-0 hover:opacity-100 flex items-center justify-center text-rose-400 transition-opacity cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                          <input
                            type="text"
                            inputMode="url"
                            value={prod.imagen_url || ''}
                            onChange={(e) => actualizarProducto(index, 'imagen_url', e.target.value)}
                            placeholder="O pegá un link https://... (se genera solo al subir)"
                            className="w-full px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-zinc-300"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Descripción breve
                          </label>
                          <input
                            type="text"
                            value={prod.descripcion || ''}
                            onChange={(e) => actualizarProducto(index, 'descripcion', e.target.value)}
                            placeholder="Masa hojaldrada, almíbar artesanal..."
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white"
                          />
                        </div>
                      </div>

                      {/* Toggle de Oferta */}
                      <div className="pt-2 border-t border-zinc-900 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => toggleOferta(index)}
                            className={`text-xs px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer ${
                              prod.es_oferta
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : (limiteOfertasDiarias === 0 && limiteOfertasSemanales === 0)
                                ? 'bg-zinc-900 text-zinc-600 border-zinc-800/60 opacity-60'
                                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {prod.es_oferta
                              ? 'En Oferta Barrial'
                              : (limiteOfertasDiarias === 0 && limiteOfertasSemanales === 0)
                              ? 'Ofertas solo en Premium/Gold'
                              : 'Marcar como Oferta'}
                          </button>

                          {prod.es_oferta && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-zinc-400">Precio Oferta ($):</span>
                              <input
                                type="number"
                                value={prod.precio_oferta || ''}
                                onChange={(e) => actualizarProducto(index, 'precio_oferta', e.target.value)}
                                placeholder="6500"
                                className="w-28 px-3 py-1 bg-zinc-900 border border-amber-500/40 rounded-lg text-xs text-amber-300 font-bold font-mono"
                              />
                            </div>
                          )}
                        </div>

                        {prod.es_oferta && (
                          <div className="flex items-center gap-2 pt-1 border-t border-zinc-900/80">
                            <span className="text-[11px] text-zinc-400">Tipo de oferta:</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => cambiarTipoOferta(index, 'diaria')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  prod.tipo_oferta === 'diaria'
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                                    : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                                }`}
                              >
                                Diaria (24 hs)
                              </button>
                              <button
                                type="button"
                                onClick={() => cambiarTipoOferta(index, 'semanal')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                  prod.tipo_oferta !== 'diaria'
                                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/50'
                                    : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                                }`}
                              >
                                Semanal (7 días)
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled={productos.length >= limiteProductos}
                    onClick={agregarProducto}
                    className="w-full py-2.5 px-4 rounded-xl border border-dashed border-zinc-800 hover:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed bg-zinc-950 text-xs font-semibold text-zinc-300 hover:text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-indigo-400" />
                    {productos.length >= limiteProductos
                      ? `Límite del plan alcanzado (${limiteProductos} artículos)`
                      : `Agregar otro producto al catálogo (${productos.length}/${limiteProductos})`}
                  </button>
                </div>
              )}
            </div>

            {/* Recordatorio de asistencia al pie del formulario */}
            <div className="p-4 rounded-2xl bg-zinc-900/90 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-zinc-300">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong className="text-white">¿Inconvenientes al cargar tu comercio?</strong> Comunicate con soporte para ayudarte.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={SOPORTE_CARGA_MAILTO_URL}
                  className="py-1.5 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-cyan-500/30 text-cyan-300 font-semibold inline-flex items-center gap-1.5 transition-colors no-underline"
                >
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{SOPORTE_CARGA_EMAIL}</span>
                </a>
                <a
                  href={SOPORTE_CARGA_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => abrirWhatsAppDirecto(e, SOPORTE_CARGA_WHATSAPP_URL)}
                  className="py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 transition-colors no-underline"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp 11 6144-0296</span>
                </a>
              </div>
            </div>

            {/* Botón de Envío */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <Link
                href="/"
                className="py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white font-semibold text-xs transition-colors"
              >
                Cancelar
              </Link>

              <button
                type="submit"
                disabled={guardando}
                className="py-3 px-8 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 disabled:opacity-50 text-white font-bold text-sm transition-all shadow-xl shadow-cyan-950/60 flex items-center gap-2 cursor-pointer"
              >
                {guardando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Registrando en el mapa...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Publicar Comercio en el Barrio
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
