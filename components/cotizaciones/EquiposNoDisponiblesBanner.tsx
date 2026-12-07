'use client';

import { Icon } from '@/components/ui/Icon';
import { ESTADO_LABELS } from '@/lib/equipos';
import type { Cotizacion } from '@/types/api';

// Replica el gate de aprobación del backend: cualquier equipo que no esté DISPONIBLE bloquea la aprobación.
export function equiposNoDisponibles(cotizacion: Cotizacion) {
  return (cotizacion.items ?? []).flatMap((it) =>
    // Los ítems de renovación ya están RENTADO por la renta original y el backend no los valida.
    it.tipo === 'EQUIPO' && it.equipo && !it.cotizacionItemOrigenId && it.equipo.estado !== 'DISPONIBLE'
      ? [it.equipo]
      : [],
  );
}

export function EquiposNoDisponiblesBanner({ cotizacion }: { cotizacion: Cotizacion }) {
  // Solo informa mientras la aprobación sigue pendiente; en otros estados ya no aplica.
  if (cotizacion.estado !== 'BORRADOR' && cotizacion.estado !== 'ENVIADA') return null;

  const equipos = equiposNoDisponibles(cotizacion);
  if (equipos.length === 0) return null;

  const unico = equipos.length === 1;

  return (
    <div role="status" className="flex items-start gap-2 p-3 rounded-md border border-warn-soft bg-warn-soft text-warn text-sm">
      <span className="mt-0.5 shrink-0"><Icon name="alertTriangle" size={16} /></span>
      <div>
        <p className="font-medium">
          {unico
            ? `No se puede aprobar esta cotización hasta que el equipo ${equipos[0].nombre} (${equipos[0].codigo}) esté nuevamente disponible.`
            : 'No se puede aprobar esta cotización hasta que estos equipos estén nuevamente disponibles:'}
        </p>
        {unico ? (
          <p className="text-xs mt-0.5">Estado actual: {ESTADO_LABELS[equipos[0].estado]}.</p>
        ) : (
          <ul className="mt-1 space-y-0.5 text-xs">
            {equipos.map((e) => (
              <li key={e.id}>
                <span className="font-medium">{e.nombre}</span>{' '}
                <span className="font-mono">({e.codigo})</span> — {ESTADO_LABELS[e.estado]}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs mt-1 opacity-80">Podés seguir editándola y enviarla al cliente.</p>
      </div>
    </div>
  );
}
