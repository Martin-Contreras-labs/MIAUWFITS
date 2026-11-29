/**
 * Quita el fondo de una foto en el propio teléfono (WebAssembly). La librería se carga solo
 * cuando se necesita, para no hacer pesada la app. La primera vez descarga el modelo de
 * recorte desde el CDN de IMG.LY; después el navegador lo guarda en caché.
 * Ninguna foto sale del teléfono: solo se descarga el modelo.
 */
export async function removeBackgroundOnDevice(input: Blob, onProgress?: (fraction: number) => void): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal');
  return removeBackground(input, {
    output: { format: 'image/png' },
    progress: (_key: string, current: number, total: number) => {
      if (total > 0) onProgress?.(Math.min(1, current / total));
    },
  });
}
