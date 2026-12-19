import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { ESTADO_META } from '@/components/cotizaciones/detalle/PerdidasCard';
import { formatDate } from '@/lib/utils';
import type { PerdidaActual } from '@/types/api';

export function PerdidaActualCard({ perdida }: { perdida: PerdidaActual }) {
  const meta = ESTADO_META[perdida.estadoFacturacion];
  const cotizacionVenta = perdida.cotizacionVentaItem?.cotizacion ?? null;
  const factura = cotizacionVenta?.factura ?? null;

  return (
    <div className="rounded-lg border border-danger-soft bg-surface p-4">
      <h3 className="font-semibold text-tx mb-3">Perdido</h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4 text-sm">
        <div>
          <dt className="text-xs text-tx-3">Cliente</dt>
          <dd>{perdida.clienteNombre}</dd>
        </div>
        <div>
          <dt className="text-xs text-tx-3">Acta de entrega</dt>
          <dd className="font-mono">{perdida.actaEntregaItem.actaEntrega.numeroActa}</dd>
        </div>
        <div>
          <dt className="text-xs text-tx-3">Fecha</dt>
          <dd>{formatDate(perdida.fecha)}</dd>
        </div>
        <div>
          <dt className="text-xs text-tx-3">Facturación</dt>
          <dd className="flex flex-col gap-1 items-start">
            <Badge status={meta.label} kind={meta.kind} />
            {factura ? (
              <Link href={`/facturas/${factura.id}`} className="text-accent hover:underline font-mono text-xs">
                {factura.numeroFactura}
              </Link>
            ) : (
              cotizacionVenta && (
                <Link href={`/cotizaciones/${cotizacionVenta.id}`} className="text-accent hover:underline font-mono text-xs">
                  {cotizacionVenta.numeroCotizacion}
                </Link>
              )
            )}
          </dd>
        </div>
        {perdida.estadoFacturacion === 'NO_SE_COBRA' && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-tx-3">Motivo de no cobro</dt>
            <dd>{perdida.motivoNoCobro ?? '—'}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
