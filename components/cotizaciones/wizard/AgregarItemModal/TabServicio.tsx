'use client';

import { useState } from 'react';
import Decimal from 'decimal.js';
import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { useServicios } from '@/hooks/use-servicios';
import { useEnviarItem } from './useEnviarItem';
import { formatCurrency } from '@/lib/utils';
import { cantidadValida, mensajeCantidad, pasoCantidad, textoUnidad } from '@/lib/cantidad';
import type { Servicio } from '@/types/api';
import type { TabChildProps } from './index';

export function TabServicio(props: TabChildProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Servicio | null>(null);
  // Texto y no número: permite escribir "0." camino a 0.75 sin que el campo se corrija solo.
  const [cantidad, setCantidad] = useState('1');
  const cantidadOk = cantidadValida('SERVICIO', cantidad);

  const serviciosQ = useServicios({ search: search || undefined, activo: true });
  const agregar = useEnviarItem(props);

  async function confirmar() {
    if (!selected || !cantidadOk) return;
    await agregar.enviar(
      { tipo: 'SERVICIO', servicioId: selected.id, cantidadUnidades: Number(cantidad) },
      selected.nombre,
    );
  }

  return (
    <div className="space-y-3">
      <input
        className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx focus:outline-none focus:border-accent"
        placeholder="Buscar servicio…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {serviciosQ.isLoading ? (
        <div className="flex justify-center py-6"><Spinner /></div>
      ) : (
        <div className="border border-bd rounded-md max-h-64 overflow-y-auto">
          {(serviciosQ.data?.data ?? []).map((s) => {
            const isActive = selected?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                className={`w-full text-left px-3 py-2 border-b border-bd last:border-b-0 transition-colors ${
                  isActive ? 'bg-accent-soft' : 'hover:bg-bg-sunken'
                }`}
                onClick={() => setSelected(s)}
              >
                <div className="text-sm font-medium text-tx">{s.nombre}</div>
                <div className="font-mono text-xs text-tx-3">
                  {s.codigo} · {formatCurrency(s.tarifaBase)}/{s.unidad}
                </div>
              </button>
            );
          })}
          {serviciosQ.data?.data.length === 0 && (
            <div className="px-3 py-4 text-sm text-tx-3 text-center">Sin servicios.</div>
          )}
        </div>
      )}

      {selected && (
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-bd">
          <div>
            <label className="block text-xs font-medium text-tx-2 mb-1" htmlFor="cantidad-servicio">
              Cantidad ({textoUnidad(selected.unidad)})
            </label>
            <input
              id="cantidad-servicio"
              type="number"
              {...pasoCantidad('SERVICIO')}
              className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
            />
            {!cantidadOk && <p className="text-xs text-danger mt-1">{mensajeCantidad('SERVICIO')}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-tx-2 mb-1">Subtotal</label>
            <div className="px-3 py-2 text-sm rounded-md border border-bd bg-bg-sunken text-tx font-mono font-semibold">
              {cantidadOk ? formatCurrency(new Decimal(selected.tarifaBase).mul(cantidad).toFixed(2)) : '—'}
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-3 border-t border-bd">
        <button
          type="button"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim transition-colors disabled:opacity-50"
          disabled={!selected || !cantidadOk || agregar.isPending}
          onClick={confirmar}
        >
          <Icon name="plus" size={14} /> Agregar
        </button>
      </div>
    </div>
  );
}
