'use client';

import { useState } from 'react';
import { useConfiguracionPublica } from '@/hooks/use-configuracion';

// El logo vive en el object storage (Ajustes → URL del logo), no en public/:
// así cambiarlo no requiere redeploy. Se usa <img> porque next/image exige
// declarar el host remoto en next.config y la URL es configurable.
export function LogoEmpresa({ className }: { className?: string }) {
  const { data, isLoading } = useConfiguracionPublica();
  const [fallo, setFallo] = useState(false);

  // Mientras carga se reserva el espacio sin imagen para no mostrar un logo distinto un instante.
  if (isLoading) return <span className={`inline-block ${className ?? ''}`} aria-hidden="true" />;

  const nombre = data?.nombreEmpresa ?? 'Reinar';
  if (!data?.logoUrl || fallo) {
    return <span className={`inline-flex items-center font-semibold tracking-tight text-lg ${className ?? ''}`}>{nombre}</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={data.logoUrl} alt={nombre} className={className} onError={() => setFallo(true)} />
  );
}
