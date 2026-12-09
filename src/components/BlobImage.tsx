import { useEffect, useState } from 'react';

interface BlobImageProps {
  /** Id de la foto. La URL temporal va ligada a él: las fotos no se editan, así que el mismo id es la misma imagen. */
  id: string;
  blob: Blob;
  alt: string;
  className?: string;
  /** `lazy` en las cuadrículas: las miniaturas fuera de la pantalla no se decodifican hasta que hacen falta. */
  loading?: 'lazy' | 'eager';
}

/**
 * `<img>` de un Blob guardado (las fotos viven en IndexedDB). Crea la URL temporal al montarse y la revoca al
 * desmontarse o al cambiar de foto, para no dejar la imagen retenida en memoria. Depende solo del `id`: cada cambio
 * en la base de datos devuelve Blobs nuevos con el mismo contenido, y no hace falta rehacer las miniaturas.
 */
export function BlobImage({ id, blob, alt, className, loading }: BlobImageProps) {
  // La URL va con su id: tras cambiar de foto no se pinta la anterior (ya revocada) mientras se crea la nueva.
  const [current, setCurrent] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setCurrent({ id, url: objectUrl });
    return () => URL.revokeObjectURL(objectUrl);
    // Solo `id`, a propósito: con el mismo id, un Blob nuevo trae la misma imagen.
  }, [id]);
  const url = current?.id === id ? current.url : null;
  if (!url) return <span className={className} aria-hidden="true" />;
  return <img className={className} src={url} alt={alt} loading={loading} decoding="async" />;
}
