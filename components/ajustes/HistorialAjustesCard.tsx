'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { useAjustes } from '@/hooks/use-ajustes';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { AjusteCotizacion, RutaAjuste } from '@/types/api';

const LABEL_RUTA: Record<RutaAjuste, string> = {
  SIN_FACTURA: 'Sin factura',
  SIN_DTE: 'Sin DTE',
  REEMISION: 'Re-emisión',
  NOTA_CREDITO: 'Nota de crédito',
};

type Props = { cotizacionId?: string; facturaId?: string };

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
                <td className="px-4 py-2 text-right font-mono">{formatCurrency(a.diferencia)}</td>
                <td className="px-4 py-2"><EnlaceFiscal ajuste={a} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
