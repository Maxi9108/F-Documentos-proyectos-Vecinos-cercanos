import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient, isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const BUCKET_NAME = 'productos';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { base64, mimeType = 'image/webp', folder = 'catalogo' } = body || {};

    if (!base64 || typeof base64 !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'No se recibió ninguna imagen válida.' },
        { status: 400 }
      );
    }

    // Extraer los bytes reales quitando el prefijo data:image/...;base64, si existe
    const base64Clean = base64.includes(',') ? base64.split(',')[1] : base64;
    const buffer = Buffer.from(base64Clean, 'base64');

    // Límite de seguridad: 4 MB ya comprimido
    if (buffer.byteLength > 4 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: 'La imagen supera el tamaño máximo permitido (4 MB).' },
        { status: 400 }
      );
    }

    // Si Supabase no está configurado en local, devolver el Data URL comprimido como respaldo
    if (!isSupabaseConfigured) {
      const dataUrl = base64.startsWith('data:') ? base64 : `data:${mimeType};base64,${base64Clean}`;
      return NextResponse.json({
        ok: true,
        url: dataUrl,
        storage: 'local-fallback',
      });
    }

    const sb = getSupabaseAdminClient();

    // 1. Asegurar que el bucket público "productos" exista en Supabase Storage
    const { data: bucketInfo, error: bucketErr } = await sb.storage.getBucket(BUCKET_NAME);
    if (bucketErr || !bucketInfo) {
      await sb.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: 5242880, // 5 MB
        allowedMimeTypes: ['image/webp', 'image/jpeg', 'image/png', 'image/gif'],
      });
    } else if (!bucketInfo.public) {
      await sb.storage.updateBucket(BUCKET_NAME, { public: true });
    }

    // 2. Generar nombre único y limpio para el archivo
    const ext = mimeType.includes('png')
      ? 'png'
      : mimeType.includes('jpeg') || mimeType.includes('jpg')
      ? 'jpg'
      : 'webp';
    const carpetaLimpia = String(folder)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 40) || 'catalogo';
    const nombreArchivo = `${carpetaLimpia}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    // 3. Subir archivo al bucket de Supabase Storage
    const { error: uploadError } = await sb.storage
      .from(BUCKET_NAME)
      .upload(nombreArchivo, buffer, {
        contentType: mimeType,
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      console.warn('[/api/subir-imagen] Aviso en Supabase Storage, usando fallback comprimido:', uploadError.message);
      const dataUrl = base64.startsWith('data:') ? base64 : `data:${mimeType};base64,${base64Clean}`;
      return NextResponse.json({
        ok: true,
        url: dataUrl,
        storage: 'fallback',
      });
    }

    // 4. Obtener la URL pública directa de la imagen subida
    const { data: publicUrlData } = sb.storage.from(BUCKET_NAME).getPublicUrl(nombreArchivo);

    return NextResponse.json({
      ok: true,
      url: publicUrlData.publicUrl,
      path: nombreArchivo,
      storage: 'supabase',
    });
  } catch (error: any) {
    console.error('[/api/subir-imagen] Error interno:', error);
    return NextResponse.json(
      { ok: false, error: error?.message || 'Error interno al procesar la imagen.' },
      { status: 500 }
    );
  }
}

