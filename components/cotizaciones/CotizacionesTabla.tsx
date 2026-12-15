'use client';

import { useRouter } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { Pagination } from '@/components/ui/Pagination';
import { CotizacionStatusBadge } from '@/components/cotizaciones/CotizacionStatusBadge';
import { formatCurrency, formatDate, CLS_TACHADO } from '@/lib/utils';
import { descargarCotizacionPdf } from '@/hooks/use-cotizaciones';
import type { CotizacionListItem } from '@/types/api';

// Razón social si existe (EMPRESA y jurídicas INTERNACIONAL la tienen); si no,
// arma nombre + apellido. Fallback a "—" si falta el dato base, para no romper
// la tabla con clientes mal cargados.
function nombreCliente(c: CotizacionListItem['cliente']): string {
  return c.razonSocial ?? ([c.nombre, c.apellido].filter(Boolean).join(' ') || '—');
}

// El backend ya entrega cada grupo contiguo (original primero, variantes por letra); aquí solo se marca la jerarquía.
const SUFIJO_VARIANTE = /-[B-Z]$/;
const numeroBase = (numero: string) => numero.replace(SUFIJO_VARIANTE, '');

type Props = {
  data: CotizacionListItem[];
  loading: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
};

export function CotizacionesTabla({ data, loading, page, pageSize, total, onPage }: Props) {
  const router = useRouter();

  // Hija = fila cuyo número base coincide con el de la fila anterior; si el filtro dejó fuera a la
  // original, la primera variante del grupo hace de cabecera.
  let grupo = -1;
  const filas = data.map((c, i) => {
    const esHija = i > 0 && numeroBase(data[i - 1].numeroCotizacion) === numeroBase(c.numeroCotizacion);
    if (!esHija) grupo++;
    return { c, grupo, esHija };
  });

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon="fileText"
        title="Sin cotizaciones"
        message="No se encontraron cotizaciones con los filtros aplicados."
      />
    );
  }

  return (
    <div className="border border-bd rounded-b-md overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-bg-sunken text-2xs uppercase tracking-wider text-tx-3">
          <tr>
            <th className="text-right font-medium px-4 py-2.5 w-12">#</th>
            <th className="text-left font-medium px-4 py-2.5">Número</th>
            <th className="text-left font-medium px-4 py-2.5">Cliente</th>
            <th className="text-left font-medium px-4 py-2.5">Estado</th>
            <th className="text-right font-medium px-4 py-2.5">Ítems</th>
            <th className="text-right font-medium px-4 py-2.5">Total</th>
            <th className="text-left font-medium px-4 py-2.5">Creado</th>
            <th className="text-left font-medium px-4 py-2.5">Vence</th>
            <th className="text-center font-medium px-4 py-2.5 w-20">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ c, grupo, esHija }) => {
            // Solo CANCELADA: es la que corresponde a una factura anulada; rechazadas y descartadas no se tachan.
            const tachado = c.estado === 'CANCELADA' ? CLS_TACHADO : '';
            return (
              <tr
                key={c.id}
                className={`border-t border-bd hover:bg-bg-sunken cursor-pointer transition-colors ${esHija ? 'bg-bg-sunken/40' : ''}`}
                onClick={() => router.push(`/cotizaciones/${c.id}`)}
              >
                {/* Consecutivo absoluto por grupo sobre la paginación: el grupo 21 = #21, no #1 de pág 2. */}
                <td className="px-4 py-2.5 text-right tabular-nums text-tx-3">{esHija ? '' : (page - 1) * pageSize + grupo + 1}</td>
                <td className="px-4 py-2.5 font-mono font-medium text-tx">
                  {esHija ? (
                    <span className="inline-flex items-center gap-1.5 pl-4 text-tx-2">
                      <Icon name="cornerDownRight" size={13} className="text-tx-3" />
                      <span className={tachado}>{c.numeroCotizacion}</span>
                    </span>
                  ) : <span className={tachado}>{c.numeroCotizacion}</span>}
                </td>
                <td className={`px-4 py-2.5 text-tx ${tachado}`}>{nombreCliente(c.cliente)}</td>
                <td className="px-4 py-2.5">
                  <CotizacionStatusBadge estado={c.estado} />
                </td>
                <td className={`px-4 py-2.5 text-right tabular-nums ${tachado}`}>{c._count.items}</td>
                <td className={`px-4 py-2.5 text-right tabular-nums font-medium ${tachado}`}>{formatCurrency(c.total)}</td>
                <td className={`px-4 py-2.5 font-mono text-tx-2 text-xs ${tachado}`}>{formatDate(c.fechaCreacion)}</td>
                <td className={`px-4 py-2.5 font-mono text-tx-2 text-xs ${tachado}`}>{formatDate(c.fechaVencimiento)}</td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    className="inline-flex items-center justify-center w-8 h-8 rounded text-tx-3 hover:bg-bg hover:text-tx transition-colors"
                    title="Descargar PDF"
                    onClick={(e) => {
                      e.stopPropagation();
                      void descargarCotizacionPdf(c.id, c.numeroCotizacion);
                    }}
                  >
                    <Icon name="download" size={14} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {total > pageSize && (
        <Pagination page={page} pageSize={pageSize} total={total} onPage={onPage} />
      )}
    </div>
  );
}
