'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate, nombreCliente } from '@/lib/utils';
import type { ActaListItem } from '@/types/api';

export function ActaTablaListado({ actas }: { actas: ActaListItem[] }) {
  if (actas.length === 0) {
    return <EmptyState icon="clipboard" title="Sin actas" message="No se encontraron actas con los filtros aplicados." />;
  }
  return (
    <div className="overflow-x-auto rounded-md border border-bd">
      <table className="w-full text-sm">
        <thead className="bg-bg-sunken text-tx-2 text-xs">
          <tr>
            <th className="text-left px-3 py-2 font-medium">Número</th>
            <th className="text-left px-3 py-2 font-medium">Cotización</th>
            <th className="text-left px-3 py-2 font-medium">Factura</th>
            <th className="text-left px-3 py-2 font-medium">Cliente</th>
            <th className="text-left px-3 py-2 font-medium">Bodega</th>
            <th className="text-left px-3 py-2 font-medium">Estado</th>
            <th className="text-left px-3 py-2 font-medium">Despacho</th>
            <th className="text-left px-3 py-2 font-medium">Entrega</th>
          </tr>
        </thead>
        <tbody>
          {actas.map((a) => (
            <tr key={a.id} className="border-t border-bd hover:bg-bg-sunken transition-colors">
              {/* Logística identifica las actas por el folio del talonario físico; el consecutivo del sistema queda como referencia. */}
              <td className="px-3 py-2">
                <Link href={`/actas/${a.id}`} className="font-mono font-medium text-tx hover:text-accent">
                  {a.numeroActaFisico ?? <span className="font-sans font-normal text-tx-3">Sin folio</span>}
                </Link>
                <div className="text-2xs text-tx-3 font-mono">{a.numeroActa}</div>
              </td>
              <td className="px-3 py-2 font-mono text-xs text-tx-2">
                <Link href={`/cotizaciones/${a.cotizacion.id}`} className="hover:text-accent">
                  {a.cotizacion.numeroCotizacion}
                </Link>
              </td>
              <td className="px-3 py-2 font-mono text-xs text-tx-2">
                {a.factura ? a.factura.numeroFactura : <span className="text-tx-3">Sin factura</span>}
              </td>
              {/* Sin factura (acta cotización-first), el cliente se resuelve vía cotización. */}
              <td className="px-3 py-2 truncate max-w-xs">{nombreCliente(a.factura?.cliente ?? a.cotizacion.cliente)}</td>
              <td className="px-3 py-2 text-xs text-tx-2">{a.bodegaOrigen.nombre}</td>
              <td className="px-3 py-2"><Badge status={a.estado} /></td>
              <td className="px-3 py-2 font-mono text-xs text-tx-2">{a.fechaDespacho ? formatDate(a.fechaDespacho) : '—'}</td>
              <td className="px-3 py-2 font-mono text-xs text-tx-2">{a.fechaEntrega ? formatDate(a.fechaEntrega) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
