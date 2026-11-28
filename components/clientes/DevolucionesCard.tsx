'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { useDevoluciones, useRealizarDevolucion } from '@/hooks/use-excedentes';
import { useAuthStore } from '@/stores/auth.store';
import { formatCurrency, formatDate, hoySV, fechaSVToIso } from '@/lib/utils';
import type { DevolucionCliente } from '@/types/api';

const METODOS = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'TARJETA', label: 'Tarjeta' },
  { value: 'OTRO', label: 'Otro' },
] as const;

const LABEL_METODO: Record<string, string> = {
  ...Object.fromEntries(METODOS.map((m) => [m.value, m.label])),
  ANTICIPO: 'Anticipo',
  SALDO_A_FAVOR: 'Saldo a favor',
};

const realizarSchema = z.object({
  metodoPago: z.enum(['EFECTIVO', 'TRANSFERENCIA', 'CHEQUE', 'TARJETA', 'OTRO'], {
    message: 'Selecciona el método de pago',
  }),
  referencia: z.string().max(200, 'Máximo 200 caracteres').optional(),
  fechaRealizada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  notas: z.string().max(500, 'Máximo 500 caracteres').optional(),
});
type RealizarForm = z.infer<typeof realizarSchema>;

function RealizarDevolucionForm({ devolucion, onClose }: { devolucion: DevolucionCliente; onClose: () => void }) {
  const realizar = useRealizarDevolucion();
  const { register, handleSubmit, formState: { errors }, setError } = useForm<RealizarForm>({
    resolver: zodResolver(realizarSchema),
    defaultValues: { metodoPago: 'TRANSFERENCIA', fechaRealizada: hoySV() },
  });

  async function onSubmit(values: RealizarForm) {
    try {
      await realizar.mutateAsync({
        id: devolucion.id,
        data: {
          metodoPago: values.metodoPago,
          referencia: values.referencia || undefined,
          // El backend exige datetime ISO; anclamos a medianoche SV como el resto de fechas calendario.
          fechaRealizada: fechaSVToIso(values.fechaRealizada),
          notas: values.notas || undefined,
        },
      });
      onClose();
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      if (msg) setError('root', { message: msg });
    }
  }

  const inputCls = 'w-full px-2 py-1.5 rounded border border-bd bg-bg text-sm';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="bg-bg-sunken border border-bd rounded-md p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div>
          <label className="block text-xs text-tx-3 mb-1">Método</label>
          <select {...register('metodoPago')} className={inputCls}>
            {METODOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          {errors.metodoPago && <p className="text-xs text-danger mt-1">{errors.metodoPago.message}</p>}
        </div>
        <div>
          <label className="block text-xs text-tx-3 mb-1">Fecha</label>
          <input type="date" {...register('fechaRealizada')} className={`${inputCls} font-mono`} />
          {errors.fechaRealizada && <p className="text-xs text-danger mt-1">{errors.fechaRealizada.message}</p>}
        </div>
        <div>
          <label className="block text-xs text-tx-3 mb-1">Referencia</label>
          <input type="text" placeholder="N° transferencia, cheque…" {...register('referencia')} className={inputCls} />
          {errors.referencia && <p className="text-xs text-danger mt-1">{errors.referencia.message}</p>}
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs text-tx-3 mb-1">Notas</label>
          <textarea rows={2} {...register('notas')} className={inputCls} />
          {errors.notas && <p className="text-xs text-danger mt-1">{errors.notas.message}</p>}
        </div>
      </div>
      {errors.root && <p className="text-xs text-danger">{errors.root.message}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-md text-sm text-tx-2 border border-bd hover:bg-bg transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={realizar.isPending}
          className="px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim transition-colors disabled:opacity-50"
        >
          {realizar.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}

export function DevolucionesCard({ clienteId }: { clienteId: string }) {
  const rol = useAuthStore((s) => s.user?.rol);
  const puedeGestionar = rol === 'ADMIN' || rol === 'GERENTE' || rol === 'OPERADOR';
  const [abierta, setAbierta] = useState<string | null>(null);
  const { data, isLoading } = useDevoluciones({ clienteId, limit: 50 });
  const devoluciones = data?.data ?? [];

  return (
    <div className="rounded-lg border border-bd bg-surface overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-bd">
        <h3 className="text-sm font-semibold text-tx">Devoluciones</h3>
        {data && <span className="text-xs text-tx-3">{data.meta.total}</span>}
      </div>
      {isLoading ? (
        <div className="px-4 py-6 flex justify-center"><Spinner /></div>
      ) : devoluciones.length === 0 ? (
        <div className="px-4 py-4 text-sm text-tx-muted">Sin devoluciones.</div>
      ) : (
        <ul>
          {devoluciones.map((d) => (
            <li key={d.id} className="border-t border-bd first:border-0 px-4 py-3 space-y-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span className="font-mono font-medium text-tx">{formatCurrency(d.monto)}</span>
                <Badge status={d.estado === 'REALIZADA' ? 'Realizada' : 'Pendiente'} kind={d.estado === 'REALIZADA' ? 'ok' : 'warn'} />
                <Link href={`/facturas/${d.facturaId}`} className="text-xs text-accent hover:underline">Ver factura</Link>
                {d.estado === 'REALIZADA' && (
                  <span className="text-xs text-tx-2">
                    {d.metodoPago ? LABEL_METODO[d.metodoPago] : '—'}
                    {d.fechaRealizada && <> · <span className="font-mono">{formatDate(d.fechaRealizada)}</span></>}
                    {d.referencia && <> · <span className="font-mono">{d.referencia}</span></>}
                  </span>
                )}
                {d.estado === 'PENDIENTE' && puedeGestionar && abierta !== d.id && (
                  <button
                    type="button"
                    onClick={() => setAbierta(d.id)}
                    className="ml-auto px-2.5 py-1 rounded-md text-xs font-medium border border-bd text-tx-2 hover:bg-bg-sunken"
                  >
                    Marcar realizada
                  </button>
                )}
              </div>
              {abierta === d.id && <RealizarDevolucionForm devolucion={d} onClose={() => setAbierta(null)} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
