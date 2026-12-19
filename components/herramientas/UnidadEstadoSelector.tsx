'use client';

import { useState } from 'react';
import { ConfirmRow } from '@/components/ui/ConfirmRow';
import { useAuthStore } from '@/stores/auth.store';
import { useCambiarEstadoUnidad } from '@/hooks/use-herramientas';
import { ESTADO_HERRAMIENTA_LABEL } from '@/lib/herramientas';
import type { EstadoHerramienta, EstadoUnidadEditable } from '@/types/api';

const ESTADOS_EDITABLES: EstadoUnidadEditable[] = [
  'DISPONIBLE',
  'MANTENIMIENTO',
  'USO_INTERNO',
  'INACTIVO',
];

// Cada botón usa el mismo color que el <Badge> del estado correspondiente.
// El estado actual se renderiza mudo (gris) para reforzar que ya está aplicado.
const ESTADO_BTN_CLS: Record<EstadoUnidadEditable, string> = {
  DISPONIBLE: 'border-ok-soft text-ok bg-surface hover:bg-ok-soft',
  MANTENIMIENTO: 'border-warn-soft text-warn bg-surface hover:bg-warn-soft',
  USO_INTERNO: 'border-bd text-tx-2 bg-surface hover:bg-bg-sunken',
  INACTIVO: 'border-danger-soft text-danger bg-surface hover:bg-danger-soft',
};

type Props = {
  unidadId: string;
  tipoId: string;
  estadoActual: EstadoHerramienta;
};

export function UnidadEstadoSelector({ unidadId, tipoId, estadoActual }: Props) {
  const cambiar = useCambiarEstadoUnidad();
  const rol = useAuthStore((s) => s.user?.rol);
  const [confirmEstado, setConfirmEstado] = useState<EstadoUnidadEditable | null>(null);

  // Desde PERDIDO solo se reabre a DISPONIBLE o INACTIVO (regla del backend).
  const estadosOfrecidos =
    estadoActual === 'PERDIDO' ? ESTADOS_EDITABLES.filter((e) => e === 'DISPONIBLE' || e === 'INACTIVO') : ESTADOS_EDITABLES;

  // El backend rechaza con 403 a quien no sea ADMIN; no ofrecemos un selector que fallaría.
  if (estadoActual === 'PERDIDO' && rol !== 'ADMIN') return null;

  // RENTADA no se ofrece como opción — lo gestiona el sistema
  // (actas). Mostramos un aviso en lugar del selector.
  if (estadoActual === 'RENTADA') {
    return (
      <p className="text-sm text-tx-2">
        Este estado lo gestionan automáticamente cotizaciones y actas. No se puede modificar manualmente.
      </p>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2 text-sm">
        {estadosOfrecidos.map((e) => (
          <button
            key={e}
            type="button"
            disabled={estadoActual === e}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1 rounded-md border text-xs font-medium transition-colors ${
              estadoActual === e
                ? 'border-bd bg-bg-sunken text-tx-3 cursor-not-allowed'
                : ESTADO_BTN_CLS[e]
            }`}
            onClick={() => setConfirmEstado(e)}
          >
            {ESTADO_HERRAMIENTA_LABEL[e]}
          </button>
        ))}
      </div>

      {confirmEstado && (
        <div className="mt-3">
          <ConfirmRow
            message={
              <>
                ¿Cambiar el estado de esta unidad a <b>{ESTADO_HERRAMIENTA_LABEL[confirmEstado]}</b>?
              </>
            }
            onCancel={() => setConfirmEstado(null)}
            onConfirm={() => {
              cambiar.mutate({ unidadId, tipoId, estado: confirmEstado });
              setConfirmEstado(null);
            }}
            confirmLabel="Sí, cambiar"
            variant="primary"
          />
        </div>
      )}
    </>
  );
}
