/**
 * Comprime y redimensiona una imagen en el navegador a formato WebP liviano (~50-80 KB)
 * antes de subirla a Supabase Storage.
 */
export async function comprimirImagenWebP(
  file: File,
  maxDimension = 900,
  quality = 0.82
): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ base64: dataUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Intentar exportar en formato WebP; si el navegador no soporta WebP, usar JPEG
        let outputDataUrl = canvas.toDataURL('image/webp', quality);
        let mimeType = 'image/webp';
        if (!outputDataUrl.startsWith('data:image/webp')) {
          outputDataUrl = canvas.toDataURL('image/jpeg', quality);
          mimeType = 'image/jpeg';
        }

        resolve({ base64: outputDataUrl, mimeType });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Comprime la imagen seleccionada por el usuario y la sube a Supabase Storage
 * devolviendo la URL pública generada automáticamente.
 */
export async function subirImagenProducto(
  file: File,
  folder = 'catalogo'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    if (!file.type.startsWith('image/')) {
      return { ok: false, error: 'Por favor seleccioná un archivo de imagen (JPG, PNG, WebP).' };
    }

    const { base64, mimeType } = await comprimirImagenWebP(file);

    const res = await fetch('/api/subir-imagen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64, mimeType, folder }),
    });

    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.url) {
      return {
        ok: false,
        error: data?.error || 'No se pudo subir la imagen en este momento.',
      };
    }

    return { ok: true, url: data.url };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Error al comprimir o subir la imagen.',
    };
  }
}

