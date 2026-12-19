'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import {
  useGenerarVentaPerdida,
  useNoCobrarPerdida,
  usePerdidasCotizacion,
} from '@/hooks/use-perdidas';
import { useAuthStore } from '@/stores/auth.store';
import type { EstadoFacturacionPerdida, PerdidaConEstado } from '@/types/api';

export const ESTADO_META: Record<EstadoFacturacionPerdida, { label: string; kind: 'warn' | 'neutral' | 'info' | 'ok' }> = {
  PENDIENTE: { label: 'Pendiente de cobro', kind: 'warn' },
  NO_SE_COBRA: { label: 'No se cobrará', kind: 'neutral' },
  EN_COTIZACION: { label: 'En cotización de venta', kind: 'info' },
  FACTURADA: { label: 'Facturada', kind: 'ok' },
};

function nombreItem(p: PerdidaConEstado): string {
  if (p.equipo) return `${p.equipo.nombre} (${p.equipo.codigo})`;
  if (p.herramientaUnidad) return `${p.herramientaUnidad.herramientaTipo.nombre} (${p.herramientaUnidad.codigoInterno})`;
  return p.piezaTipo?.nombre ?? 'Ítem';
}

function NoCobrarModal({ perdida, onClose }: { perdida: PerdidaConEstado; onClose: () => void }) {
  const [motivo, setMotivo] = useState('');
  const noCobrar = useNoCobrarPerdida();
  const motivoLimpio = motivo.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-lg border border-bd bg-surface shadow-xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-bd">
          <div>
            <h3 className="text-sm font-semibold text-tx">No se cobrará</h3>
            <p className="text-xs text-tx-3 mt-0.5">{nombreItem(perdida)}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-tx-3 hover:text-tx"><Icon name="x" size={16} /></button>
        </div>
        <div className="px-4 py-4 space-y-2">
          <label htmlFor="motivo-no-cobro" className="text-xs font-medium text-tx-2">Motivo (obligatorio)</label>
          <textarea
            id="motivo-no-cobro"
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className="w-full rounded-md border border-bd bg-bg px-2 py-1.5 text-sm text-tx"
            placeholder="Ej. Gerencia autorizó no cobrar el equipo"
          />
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-bd">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-md text-sm border border-bd text-tx-2 hover:bg-bg-sunken">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!motivoLimpio || noCobrar.isPending}
            onClick={() => noCobrar.mutate({ id: perdida.id, motivo: motivoLimpio }, { onSuccess: onClose })}
            className="px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50"
          >
            {noCobrar.isPending ? 'Guardando…' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PerdidasCard({ cotizacionId, esVentaPerdida }: { cotizacionId: string; esVentaPerdida: boolean }) {
  const router = useRouter();
  const rol = useAuthStore((s) => s.user?.rol);
  const { data: perdidas } = usePerdidasCotizacion(cotizacionId);
  const generar = useGenerarVentaPerdida();
  const noCobrar = useNoCobrarPerdida();
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [modal, setModal] = useState<PerdidaConEstado | null>(null);

  // La cotización de venta no origina pérdidas propias, pero se oculta igual si no hay filas.
  if (!perdidas || perdidas.length === 0 || esVentaPerdida) return null;

  const puedeGenerar = rol === 'ADMIN' || rol === 'GERENTE' || rol === 'OPERADOR';
  const puedeDecidir = rol === 'ADMIN' || rol === 'GERENTE';
  const pendientes = new Set(perdidas.filter((p) => p.estadoFacturacion === 'PENDIENTE').map((p) => p.id));
  // Una pérdida que dejó de estar pendiente (otro usuario la tomó) no debe viajar en el POST.
  const idsElegidos = seleccion.filter((id) => pendientes.has(id));

  function alternar(id: string) {
    setSeleccion((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function generarVenta() {
    generar.mutate(
      { cotizacionId, perdidaIds: idsElegidos },
      { onSuccess: (r) => router.push(`/cotizaciones/${r.cotizacionId}`) },
    );
  }

  return (
    <div className="bg-bg border border-bd rounded-md p-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-medium text-tx">Pérdidas de inventario</h3>
          <p className="text-xs text-tx-3 mt-0.5">
            Equipo no devuelto por pérdida. Se cobra mediante una cotización de venta.
          </p>
        </div>
        {puedeGenerar && (
          <button
            type="button"
            disabled={idsElegidos.length === 0 || generar.isPending}
            onClick={generarVenta}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50"
          >
            <Icon name="receipt" size={14} /> {generar.isPending ? 'Generando…' : 'Generar cotización de venta'}
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-tx-3 border-b border-bd">
              <th className="py-1.5 pr-2 w-6" />
              <th className="py-1.5 pr-2 font-medium">Ítem</th>
              <th className="py-1.5 pr-2 font-medium text-right">Cant.</th>
              <th className="py-1.5 pr-2 font-medium">Acta</th>
              <th className="py-1.5 pr-2 font-medium">Facturación</th>
              <th className="py-1.5 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-bd">
            {perdidas.map((p) => {
              const meta = ESTADO_META[p.estadoFacturacion];
              const venta = p.cotizacionVentaItem?.cotizacion;
              const factura = venta?.factura;
              return (
                <tr key={p.id} className="align-top">
                  <td className="py-2 pr-2">
                    {puedeGenerar && p.estadoFacturacion === 'PENDIENTE' && (
                      <input
                        type="checkbox"
                        className="accent-accent"
                        aria-label={`Seleccionar ${nombreItem(p)}`}
                        checked={seleccion.includes(p.id)}
                        onChange={() => alternar(p.id)}
                      />
                    )}
                  </td>
                  <td className="py-2 pr-2 text-tx">{nombreItem(p)}</td>
                  <td className="py-2 pr-2 text-right font-mono">{p.cantidad}</td>
                  <td className="py-2 pr-2 font-mono text-xs text-tx-2">{p.actaEntregaItem.actaEntrega.numeroActa}</td>
                  <td className="py-2 pr-2">
                    <div className="space-y-1">
                      <Badge status={meta.label} kind={meta.kind} />
                      {p.estadoFacturacion === 'EN_COTIZACION' && venta && (
                        <div>
                          <Link href={`/cotizaciones/${venta.id}`} className="text-xs font-mono text-info hover:underline">
                            {venta.numeroCotizacion}
                          </Link>
                        </div>
                      )}
                      {p.estadoFacturacion === 'FACTURADA' && factura && (
                        <div>
                          <Link href={`/facturas/${factura.id}`} className="text-xs font-mono text-info hover:underline">
                            {factura.numeroFactura}
                          </Link>
                        </div>
                      )}
                      {p.estadoFacturacion === 'NO_SE_COBRA' && p.motivoNoCobro && (
                        <p className="text-xs text-tx-3">
                          {p.motivoNoCobro}{p.noCobroPor ? ` — ${p.noCobroPor.nombre}` : ''}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {puedeDecidir && p.estadoFacturacion === 'PENDIENTE' && (
                      <button type="button" onClick={() => setModal(p)} className="text-xs text-tx-2 hover:text-tx underline">
                        No se cobrará
                      </button>
                    )}
                    {puedeDecidir && p.estadoFacturacion === 'NO_SE_COBRA' && (
                      <button
                        type="button"
                        disabled={noCobrar.isPending}
                        onClick={() => noCobrar.mutate({ id: p.id, deshacer: true })}
                        className="text-xs text-tx-2 hover:text-tx underline disabled:opacity-50"
                      >
                        Deshacer
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modal && <NoCobrarModal perdida={modal} onClose={() => setModal(null)} />}
    </div>
  );
}
