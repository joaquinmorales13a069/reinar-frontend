'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { agruparItemsCuerpo } from '@/lib/items-cuerpo';
import { cantidadConUnidad } from '@/lib/cantidad';
import { PiezaCuerpoRow } from '@/components/cotizaciones/items/PiezaCuerpoRow';
import { formatCurrency } from '@/lib/utils';
import type { Factura } from '@/types/api';

const PERIODO_LABEL: Record<string, string> = {
  DIA: 'Día',
  SEMANA: 'Semana',
  QUINCENA: 'Quincena',
  MES: 'Mes',
  CUSTOM: 'Custom',
};
export function ItemsFacturadosCard({ factura }: { factura: Factura }) {
  const items = factura.cotizacion.items ?? [];
  return (
    <div className="bg-bg border border-bd rounded-md">
      <div className="flex items-center justify-between px-4 py-3 border-b border-bd">
        <h3 className="text-sm font-medium text-tx">Ítems facturados</h3>
        <span className="text-xs text-tx-3">
          Origen:{' '}
          <Link
            href={`/cotizaciones/${factura.cotizacionId}`}
            className="font-mono hover:underline"
          >
            {factura.cotizacion.numeroCotizacion}
          </Link>
        </span>
      </div>
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-bg-sunken text-2xs uppercase tracking-wider text-tx-3">
          <tr>
            <th className="text-left font-medium px-4 py-2">Descripción</th>
            <th className="text-left font-medium px-4 py-2 w-28">Tramo</th>
            <th className="text-right font-medium px-4 py-2 w-28">Cant.</th>
            <th className="text-right font-medium px-4 py-2 w-28">Precio por día</th>
            <th className="text-right font-medium px-4 py-2 w-28">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {agruparItemsCuerpo(items).map(({ item: it, piezas }) => {
            const aplicaDias = it.tipo !== 'SERVICIO' && it.tipo !== 'CONSUMIBLE';
            return (
            <Fragment key={it.id}>
            <tr className="border-t border-bd">
              <td className="px-4 py-2 text-sm">{it.descripcion}</td>
              <td className="px-4 py-2 text-xs text-tx-3">
                {PERIODO_LABEL[it.periodo] ?? it.periodo}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {cantidadConUnidad(it)}
                {aplicaDias && it.cantidadDias > 1 && (
                  <span className="text-tx-3"> × {it.cantidadDias} días</span>
                )}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatCurrency(it.tarifaAplicada)}
                {aplicaDias && <span className="text-tx-3">/día</span>}
              </td>
              <td className="px-4 py-2 text-right tabular-nums font-medium">
                {formatCurrency(it.subtotal)}
              </td>
            </tr>
            {piezas.map((p) => (
              <PiezaCuerpoRow key={p.id} nombre={p.descripcion} cantidad={p.cantidadUnidades} entre={1} despues={2} padding="px-4" />
            ))}
            </Fragment>
            );
          })}
        </tbody>
        <tfoot className="bg-bg-sunken text-sm">
          <tr>
            <td colSpan={4} className="text-right text-tx-2 px-4 py-1.5">
              Subtotal
            </td>
            <td className="text-right tabular-nums px-4 py-1.5">
              {formatCurrency(factura.subtotal)}
            </td>
          </tr>
          <tr>
            <td colSpan={4} className="text-right text-tx-2 px-4 py-1.5">
              {factura.exentoIva ? 'Exento de IVA' : `IVA (${factura.porcentajeIva}%)`}
            </td>
            <td className="text-right tabular-nums px-4 py-1.5">
              {formatCurrency(factura.montoIva)}
            </td>
          </tr>
          <tr>
            <td colSpan={4} className="text-right font-bold px-4 py-2 border-t border-bd">
              Total
            </td>
            <td className="text-right tabular-nums font-bold text-base px-4 py-2 border-t border-bd">
              {formatCurrency(factura.total)}
            </td>
          </tr>
        </tfoot>
      </table>
      </div>
    </div>
  );
}
