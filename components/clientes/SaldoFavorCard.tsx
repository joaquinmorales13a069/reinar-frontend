'use client';

import Link from 'next/link';
import { Spinner } from '@/components/ui/Spinner';
import { useSaldoFavor } from '@/hooks/use-excedentes';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { TipoMovimientoSaldo } from '@/types/api';

const LABEL_MOVIMIENTO: Record<TipoMovimientoSaldo, string> = {
  ABONO: 'Abono',
  CONSUMO: 'Consumo',
};

export function SaldoFavorCard({ clienteId }: { clienteId: string }) {
  const { data, isLoading } = useSaldoFavor(clienteId);

  return (
    <div className="rounded-lg border border-bd bg-surface overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-bd">
        <h3 className="text-sm font-semibold text-tx">Saldo a favor</h3>
        {data && <span className="font-mono text-sm font-medium text-tx">{formatCurrency(data.saldo)}</span>}
      </div>
      {isLoading ? (
        <div className="px-4 py-6 flex justify-center"><Spinner /></div>
      ) : !data || data.movimientos.length === 0 ? (
        <div className="px-4 py-4 text-sm text-tx-muted">Sin movimientos de saldo.</div>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-bg-sunken text-2xs uppercase tracking-wider text-tx-3">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Fecha</th>
              <th className="text-left px-4 py-2 font-medium">Tipo</th>
              <th className="text-right px-4 py-2 font-medium">Monto</th>
              <th className="text-left px-4 py-2 font-medium">Factura</th>
            </tr>
          </thead>
          <tbody>
            {data.movimientos.map((m) => (
              <tr key={m.id} className="border-t border-bd">
                <td className="px-4 py-2 font-mono text-xs text-tx-2">{formatDateTime(m.createdAt)}</td>
                <td className="px-4 py-2">{LABEL_MOVIMIENTO[m.tipo]}</td>
                <td className={`px-4 py-2 text-right font-mono ${m.tipo === 'ABONO' ? 'text-ok' : 'text-danger'}`}>
                  {m.tipo === 'ABONO' ? '+' : '−'}{formatCurrency(m.monto)}
                </td>
                <td className="px-4 py-2">
                  {m.facturaOrigenId ? (
                    <Link href={`/facturas/${m.facturaOrigenId}`} className="text-xs text-accent hover:underline">Ver factura</Link>
                  ) : (
                    <span className="text-tx-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
