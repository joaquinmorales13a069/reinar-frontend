'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badge';
import { usePiezas, useCuerpos } from '@/hooks/use-andamios';
import { useAgregarItemCotizacion } from '@/hooks/use-cotizaciones';
import { formatCurrency } from '@/lib/utils';
import type { PiezaTipo, CuerpoTipo, PeriodoItem } from '@/types/api';
import type { TabChildProps } from './index';

// QUINCENA se omite porque la base de datos solo tiene tarifaDia/Semana/Mes.
const PERIODOS: { value: Exclude<PeriodoItem, 'CUSTOM' | 'QUINCENA'>; label: string }[] = [
  { value: 'DIA',    label: 'Día' },
  { value: 'SEMANA', label: 'Semana' },
  { value: 'MES',    label: 'Mes' },
];

type Modo = 'pieza' | 'cuerpo';

export function TabAndamio({ cotizacionId, onAdded }: TabChildProps) {
  const [modo, setModo] = useState<Modo>('pieza');
  const [periodo, setPeriodo] = useState<Exclude<PeriodoItem, 'CUSTOM' | 'QUINCENA'>>('DIA');
  const [cantidadUnidades, setCantidadUnidades] = useState(1);
  const [cantidadDias, setCantidadDias] = useState(1);
  const [piezaSel, setPiezaSel] = useState<PiezaTipo | null>(null);
  const [cuerpoSel, setCuerpoSel] = useState<CuerpoTipo | null>(null);

  const piezasQ = usePiezas({});
  const cuerposQ = useCuerpos({});
  const agregar = useAgregarItemCotizacion();

  function tarifaPorTramo(p: PiezaTipo | CuerpoTipo, per: Exclude<PeriodoItem, 'CUSTOM' | 'QUINCENA'>): string {
    if (per === 'DIA') return p.tarifaDia;
    if (per === 'SEMANA') return p.tarifaSemana;
    return p.tarifaMes;
  }

  async function confirmarPieza() {
    if (!piezaSel) return;
    await agregar.mutateAsync({
      id: cotizacionId,
      data: {
        tipo: 'PIEZA_ANDAMIO',
        piezaTipoId: piezaSel.id,
        cantidadUnidades,
        cantidadDias,
        periodo,
      },
    });
    onAdded();
  }

  // El servidor crea el cuerpo con su tarifa y las piezas hijas en una sola transacción.
  async function confirmarCuerpo() {
    if (!cuerpoSel) return;
    await agregar.mutateAsync({
      id: cotizacionId,
      data: {
        tipo: 'CUERPO_ANDAMIO',
        cuerpoTipoId: cuerpoSel.id,
        cantidadUnidades,
        cantidadDias,
        periodo,
      },
    });
    onAdded();
  }

  return (
    <div className="space-y-3">
      <div className="inline-flex gap-1 p-1 bg-bg-sunken rounded-md">
        {(['pieza', 'cuerpo'] as Modo[]).map((m) => (
          <button
            key={m}
            type="button"
            className={`px-3 py-1.5 text-sm rounded transition-colors ${
              modo === m ? 'bg-bg text-tx font-medium shadow-sm' : 'text-tx-2 hover:text-tx'
            }`}
            onClick={() => {
              setModo(m);
              setPiezaSel(null);
              setCuerpoSel(null);
            }}
          >
            {m === 'pieza' ? 'Por pieza' : 'Por cuerpo'}
          </button>
        ))}
      </div>

      {modo === 'pieza' && (
        <>
          {piezasQ.isLoading ? (
            <div className="flex justify-center py-6"><Spinner /></div>
          ) : (
            <div className="border border-bd rounded-md max-h-64 overflow-y-auto">
              {(piezasQ.data ?? []).map((p) => {
                const isActive = piezaSel?.id === p.id;
                const bajo = p.stockActual <= p.stockMinimo;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`w-full text-left px-3 py-2 border-b border-bd last:border-b-0 transition-colors ${
                      isActive ? 'bg-accent-soft' : 'hover:bg-bg-sunken'
                    }`}
                    onClick={() => setPiezaSel(p)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-tx">{p.nombre}</div>
                        <div className="font-mono text-xs text-tx-3">{formatCurrency(p.tarifaDia)}/día</div>
                      </div>
                      <Badge status={`Stock ${p.stockActual}`} kind={bajo ? 'warn' : 'ok'} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {piezaSel && (
            <div className="grid grid-cols-4 gap-3 pt-3 border-t border-bd">
              <div>
                <label className="block text-xs font-medium text-tx-2 mb-1">Tarifa</label>
                <select
                  className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx"
                  value={periodo}
                  onChange={(e) => setPeriodo(e.target.value as typeof periodo)}
                >
                  {PERIODOS.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-tx-2 mb-1">Cantidad</label>
                <input
                  type="number"
                  min={1}
                  className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
                  value={cantidadUnidades}
                  onChange={(e) => setCantidadUnidades(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-tx-2 mb-1">Días</label>
                <input
                  type="number"
                  min={1}
                  className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
                  value={cantidadDias}
                  onChange={(e) => setCantidadDias(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-tx-2 mb-1">Subtotal</label>
                <div className="px-3 py-2 text-sm rounded-md border border-bd bg-bg-sunken text-tx font-mono font-semibold">
                  {(() => {
                    // Las tarifas de cada tramo son precios diarios: siempre multiplican por días.
                    const tarifa = Number(tarifaPorTramo(piezaSel, periodo));
                    const monto = tarifa * cantidadUnidades * cantidadDias;
                    return formatCurrency(monto.toFixed(2));
                  })()}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-bd">
            <button
              type="button"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim transition-colors disabled:opacity-50"
              disabled={!piezaSel || agregar.isPending}
              onClick={confirmarPieza}
            >
              <Icon name="plus" size={14} /> Agregar
            </button>
          </div>
        </>
      )}

      {modo === 'cuerpo' && (
        <>
          {cuerposQ.isLoading ? (
            <div className="flex justify-center py-6"><Spinner /></div>
          ) : (
            <div className="border border-bd rounded-md max-h-64 overflow-y-auto">
              {(cuerposQ.data ?? []).map((c) => {
                const isActive = cuerpoSel?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`w-full text-left px-3 py-2 border-b border-bd last:border-b-0 transition-colors ${
                      isActive ? 'bg-accent-soft' : 'hover:bg-bg-sunken'
                    }`}
                    onClick={() => setCuerpoSel(c)}
                  >
                    <div className="text-sm font-medium text-tx">{c.nombre}</div>
                    <div className="text-xs text-tx-3">
                      <span className="font-mono">{formatCurrency(c.tarifaDia)}/día</span>
                      {' · '}{c.componentes.length} tipos · stock: {c.stockCuerposDisponibles}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {cuerpoSel && (
            <div className="space-y-3 pt-3 border-t border-bd">
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-tx-2 mb-1">Tarifa</label>
                  <select
                    className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx"
                    value={periodo}
                    onChange={(e) => setPeriodo(e.target.value as typeof periodo)}
                  >
                    {PERIODOS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-tx-2 mb-1">Cantidad de cuerpos</label>
                  <input
                    type="number"
                    min={1}
                    className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
                    value={cantidadUnidades}
                    onChange={(e) => setCantidadUnidades(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-tx-2 mb-1">Días</label>
                  <input
                    type="number"
                    min={1}
                    className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
                    value={cantidadDias}
                    onChange={(e) => setCantidadDias(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-tx-2 mb-1">Subtotal</label>
                  <div className="px-3 py-2 text-sm rounded-md border border-bd bg-bg-sunken text-tx font-mono font-semibold">
                    {formatCurrency(
                      (Number(tarifaPorTramo(cuerpoSel, periodo)) * cantidadUnidades * cantidadDias).toFixed(2),
                    )}
                  </div>
                </div>
              </div>
              <p className="text-xs text-tx-3 m-0">
                Precio por día: <span className="font-mono">{formatCurrency(tarifaPorTramo(cuerpoSel, periodo))}</span>
                {' '}por cuerpo. La tarifa especial se ajusta luego en la tabla de ítems.
              </p>

              <div className="border border-bd rounded-md">
                <div className="px-3 py-2 bg-bg-sunken text-xs text-tx-3 uppercase tracking-wider border-b border-bd">
                  Incluye ({cuerpoSel.componentes.length} piezas)
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {cuerpoSel.componentes.map((c) => (
                      <tr key={c.id} className="border-t border-bd first:border-t-0">
                        <td className="px-3 py-1.5">{c.piezaTipo.nombre}</td>
                        <td className="px-3 py-1.5 text-right font-mono">×{c.cantidad}</td>
                        <td className="px-3 py-1.5 text-right font-mono font-medium">
                          {c.cantidad * cantidadUnidades} u.
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-bd">
            <button
              type="button"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim transition-colors disabled:opacity-50"
              disabled={!cuerpoSel || agregar.isPending}
              onClick={confirmarCuerpo}
            >
              <Icon name="plus" size={14} /> Agregar cuerpo
            </button>
          </div>
        </>
      )}
    </div>
  );
}
