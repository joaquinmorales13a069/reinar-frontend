'use client';

import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import type { CuerpoComponente } from '@/types/api';

type Props = {
  componentes: CuerpoComponente[];
};

export function CuerpoComponentesCard({ componentes }: Props) {
  return (
    <Card>
      <h3 className="text-sm font-semibold mb-3">Componentes</h3>
      <div className="overflow-x-auto rounded-md border border-bd">
        <table className="w-full text-sm">
          <thead className="bg-bg-sunken text-2xs uppercase tracking-wider text-tx-3">
            <tr>
              <th className="text-left px-3 py-2 w-12">#</th>
              <th className="text-left px-3 py-2">Pieza</th>
              <th className="text-right px-3 py-2 w-24">Cantidad</th>
            </tr>
          </thead>
          <tbody>
            {componentes.map((c, i) => (
              <tr key={c.id} className="border-t border-bd">
                <td className="px-3 py-2 font-mono text-xs text-tx-3">{i + 1}</td>
                <td className="px-3 py-2">
                  <Link href={`/andamios/piezas/${c.piezaTipo.id}`} className="hover:text-accent">
                    {c.piezaTipo.nombre}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right font-mono">×{c.cantidad}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
