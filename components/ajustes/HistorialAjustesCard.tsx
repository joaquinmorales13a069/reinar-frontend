'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { useAjustes } from '@/hooks/use-ajustes';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { diferenciaFirmada } from '@/components/cotizaciones/ajuste/AjustePreviewPanel';
import type { AjusteCotizacion, RutaAjuste } from '@/types/api';

const LABEL_RUTA: Record<RutaAjuste, string> = {
  SIN_FACTURA: 'Sin factura',
  SIN_DTE: 'Sin DTE',
  REEMISION: 'Re-emisión',
  NOTA_CREDITO: 'Nota de crédito',
};

type Props = { cotizacionId?: string; facturaId?: string };

// Los ítems agregados o eliminados se deducen de los snapshots: el ajuste no guarda esa lista aparte.
function cambiosDeItems(a: AjusteCotizacion): string | null {
  const antes = new Set(a.itemsAnteriores.map((i) => i.id));
  const despues = new Set(a.itemsNuevos.map((i) => i.id));
  const agregados = [...despues].filter((id) => !antes.has(id)).length;
  const eliminados = [...antes].filter((id) => !despues.has(id)).length;
  const partes = [
    agregados > 0 ? `+${agregados} ítem${agregados === 1 ? '' : 's'}` : null,
    eliminados > 0 ? `−${eliminados} ítem${eliminados === 1 ? '' : 's'}` : null,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(' · ') : null;
}

function EnlaceFiscal({ ajuste }: { ajuste: AjusteCotizacion }) {
  const linkCls = 'text-xs text-accent hover:underline';
  if (ajuste.estadoFiscal === 'PENDIENTE_EMISION') {
    // Pendiente: el usuario debe completar la emisión desde el documento que quedó a medias.
    const href = ajuste.notaCreditoId
      ? `/notas-credito/${ajuste.notaCreditoId}`
      : ajuste.facturaId
        ? `/facturas/${ajuste.facturaId}`
        : null;
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge status="Emisión pendiente" kind="warn" />
        {href && <Link href={href} className={linkCls}>Ir al documento</Link>}
      </div>
    );
  }
  if (ajuste.notaCredito) {
    return (
      <Link href={`/notas-credito/${ajuste.notaCredito.id}`} className={`${linkCls} font-mono`}>
        {ajuste.notaCredito.numero}
      </Link>
    );
  }
  return <span className="text-tx-muted">—</span>;
}

export function HistorialAjustesCard({ cotizacionId, facturaId }: Props) {
  const { data: ajustes = [] } = useAjustes(
    cotizacionId ? { cotizacionId } : { facturaId: facturaId ?? '' },
  );

  if (ajustes.length === 0) return null;

  return (
    <div className="bg-bg border border-bd rounded-md">
      <div className="px-4 py-3 border-b border-bd">
        <h3 className="text-sm font-medium text-tx">Historial de ajustes de renta ({ajustes.length})</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-bg-sunken text-2xs uppercase tracking-wider text-tx-3">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Número</th>
              <th className="text-left px-4 py-2 font-medium">Fecha</th>
              <th className="text-left px-4 py-2 font-medium">Usuario</th>
              <th className="text-left px-4 py-2 font-medium">Ruta</th>
              <th className="text-right px-4 py-2 font-medium">Total anterior → nuevo</th>
              <th className="text-right px-4 py-2 font-medium">Diferencia</th>
              <th className="text-left px-4 py-2 font-medium">Nota de crédito</th>
            </tr>
          </thead>
          <tbody>
            {ajustes.map((a) => (
              <tr key={a.id} className="border-t border-bd">
                <td className="px-4 py-2 font-mono font-medium text-tx">{a.numero}</td>
                <td className="px-4 py-2 font-mono text-xs text-tx-2">{formatDateTime(a.createdAt)}</td>
                <td className="px-4 py-2 text-tx-2">{a.usuario?.nombre ?? '—'}</td>
                <td className="px-4 py-2"><Badge status={LABEL_RUTA[a.ruta]} kind="info" /></td>
                <td className="px-4 py-2 text-right font-mono text-xs">
                  {formatCurrency(a.totalAnterior)} → {formatCurrency(a.totalNuevo)}
                </td>
                <td className="px-4 py-2 text-right">
                  <div className={`font-mono ${diferenciaFirmada(a.diferencia).clase}`}>{diferenciaFirmada(a.diferencia).texto}</div>
                  {cambiosDeItems(a) && <div className="text-2xs text-tx-3">{cambiosDeItems(a)}</div>}
                </td>
                <td className="px-4 py-2"><EnlaceFiscal ajuste={a} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
