import React from 'react';
import Link from 'next/link';
import BannerConoceNeoFaro from '@/components/BannerConoceNeoFaro';
import DirectorioComercios from '@/components/DirectorioComercios';
import BarraUsuarioYUbicacion from '@/components/BarraUsuarioYUbicacion';
import NeoFaroLogo from '@/components/NeoFaroLogo';
import BotonCompartirApp from '@/components/BotonCompartirApp';
import BotonInstalarPWA from '@/components/BotonInstalarPWA';
import { getComercios } from '@/lib/supabase';
import { Store } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const comercios = await getComercios();

  return (
    <main className="min-h-screen bg-black text-zinc-100 flex flex-col selection:bg-cyan-400 selection:text-black">
      {/* Barra de Navegación Superior Oscura con Estética NeoFaro */}
      <header className="sticky top-0 z-30 bg-zinc-950/95 backdrop-blur-xl border-b border-zinc-800/80 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4">
          {/* Fila 1: Logo y Acceso Rápido en Móvil */}
          <div className="flex items-center justify-between gap-2">
            <NeoFaroLogo size="md" showSlogan={true} />

            {/* Botones Móvil: Instalar, Compartir, Instagram y Mi Comercio */}
            <div className="flex md:hidden items-center gap-1.5">
              <BotonInstalarPWA />
              <BotonCompartirApp />
              <a
                href="https://www.instagram.com/neofaro.ar/"
                target="_blank"
                rel="noopener noreferrer"
                title="Seguinos en Instagram @neofaro.ar"
                aria-label="Seguinos en Instagram @neofaro.ar"
                className="p-1.5 bg-gradient-to-tr from-amber-500/20 via-pink-500/20 to-purple-600/20 hover:from-amber-500/30 hover:via-pink-500/30 hover:to-purple-600/30 border border-pink-500/40 text-pink-300 hover:text-white rounded-xl transition-all flex items-center justify-center shadow-sm cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5 text-pink-400"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <Link
                href="/mi-comercio"
                title="Mi Comercio (Ingresar a tu local o cargarlo)"
                className="py-1.5 px-2.5 bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white font-bold rounded-xl transition-all shadow-md shadow-violet-950/60 border border-cyan-400/30 flex items-center gap-1 text-xs cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden xs:inline">Mi Comercio</span>
              </Link>
            </div>
          </div>

          {/* Fila 2 en Móvil / Derecha en Escritorio: Ubicación, Usuario, Mi Comercio (Desktop) */}
          <div className="flex items-center justify-between md:justify-end gap-2 sm:gap-3 text-xs flex-wrap">
            <BarraUsuarioYUbicacion />

            <Link
              href="/mi-comercio"
              title="Portal de Mi Comercio (Ingresar a tu local o cargarlo)"
              className="hidden md:flex py-2 px-4 bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white font-bold rounded-xl transition-all shadow-md shadow-violet-950/60 hover:shadow-cyan-950/50 border border-cyan-400/30 items-center gap-2 cursor-pointer text-xs"
            >
              <Store className="w-4 h-4 text-cyan-300" />
              <span>Mi Comercio</span>
            </Link>

            <div className="hidden md:flex items-center gap-2">
              <BotonInstalarPWA />
              <BotonCompartirApp />
              <a
                href="https://www.instagram.com/neofaro.ar/"
                target="_blank"
                rel="noopener noreferrer"
                title="Seguinos en Instagram @neofaro.ar"
                className="py-2 px-3 bg-gradient-to-tr from-amber-500/20 via-pink-500/20 to-purple-600/20 hover:from-amber-500/30 hover:via-pink-500/30 hover:to-purple-600/30 border border-pink-500/40 text-pink-300 hover:text-white font-semibold rounded-xl transition-all flex items-center gap-1.5 text-xs shadow-sm hover:shadow-pink-950/40 cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5 text-pink-400"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>Instagram</span>
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Contenido Principal */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
        <BannerConoceNeoFaro />
        <DirectorioComercios initialComercios={comercios} />
      </div>

      {/* Footer Oscuro */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950 py-6 text-center text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto px-4 space-y-1">
          <p className="text-zinc-400 font-medium">
            <span className="text-white font-bold tracking-wider">NEOFARO.</span> &copy; {new Date().getFullYear()} — Descubrí tu barrio, cerca y sin vueltas.
          </p>
          <p className="text-[11px] text-zinc-500">
            Red comercial comunitaria con geolocalización satelital y promociones locales.
          </p>
          <div className="pt-2 flex items-center justify-center gap-4 text-[11px] flex-wrap">
            <a
              href="https://www.instagram.com/neofaro.ar/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-pink-400 hover:text-pink-300 font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3.5 h-3.5"
              >
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              <span>@neofaro.ar</span>
            </a>
            <span className="text-zinc-700">•</span>
            <Link href="/terminos-y-condiciones" className="text-zinc-400 hover:text-cyan-400 transition-colors">
              Términos y Condiciones (Deslinde)
            </Link>
            <span className="text-zinc-700">•</span>
            <Link href="/politica-de-privacidad" className="text-zinc-400 hover:text-cyan-400 transition-colors">
              Política de Privacidad
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
