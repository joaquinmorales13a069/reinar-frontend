'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Decimal from 'decimal.js';
import { Icon } from '@/components/ui/Icon';
import { ConfirmRow } from '@/components/ui/ConfirmRow';
import { registrarPagoSchema, type RegistrarPagoForm as Form } from '@/lib/schemas/factura';
import { useCrearPago } from '@/hooks/use-pagos';
import { useSaldoFavor } from '@/hooks/use-excedentes';
import { formatCurrency, hoySV, fechaSVToIso } from '@/lib/utils';

const METODOS: { value: Form['metodoPago']; label: string }[] = [
  { value: 'EFECTIVO',       label: 'Efectivo' },
  { value: 'TRANSFERENCIA',  label: 'Transferencia' },
  { value: 'CHEQUE',         label: 'Cheque' },
  { value: 'TARJETA',        label: 'Tarjeta' },
  { value: 'OTRO',           label: 'Otro' },
];

// onClose: cerrar form inline (usado por PagosCard del detalle de factura).
// onSuccess: navegar/refrescar después del éxito (usado por /pagos/nuevo).
// Si onSuccess está definido lo llamamos; si no, llamamos onClose. Permite
// reutilizar el mismo componente en ambos modos sin duplicar lógica de
// validación, formato de fecha SV y manejo de sobrepago.
type Props = {
  facturaId: string;
  clienteId: string;
  saldoPendiente: string;
  onClose?: () => void;
  onSuccess?: () => void;
};

export function RegistrarPagoForm({ facturaId, clienteId, saldoPendiente, onClose, onSuccess }: Props) {
  const crear = useCrearPago();
  const saldoFavorQ = useSaldoFavor(clienteId);
  const saldoFavor = new Decimal(saldoFavorQ.data?.saldo ?? 0);
  const hayCredito = saldoFavor.gt(0);
  const { register, handleSubmit, watch, formState: { errors }, setError } = useForm<Form>({
    resolver: zodResolver(registrarPagoSchema),
    defaultValues: {
      monto: new Decimal(saldoPendiente).toFixed(2),
      fecha: hoySV(),
      metodoPago: 'TRANSFERENCIA',
    },
  });

  const monto = watch('monto');
  const metodo = watch('metodoPago');
  const saldo = new Decimal(saldoPendiente);
  // Sobrepago: el backend permite registrarlo; advertimos al usuario antes
  // de confirmar para evitar accidentes con montos mal tipeados.
  const sobrepago = (() => {
    try { return new Decimal(monto).gt(saldo); } catch { return false; }
  })();

  // El backend rechaza un consumo de saldo a favor que exceda el saldo de la factura: no puede generar un nuevo excedente.
  const topeSaldoFavor = Decimal.min(saldoFavor, Decimal.max(saldo, 0));
  const mensajeTope = saldoFavor.lte(saldo)
    ? `El monto supera el saldo a favor disponible (${formatCurrency(saldoFavor.toFixed(2))}).`
    : `El monto supera el saldo pendiente de la factura (${formatCurrency(saldo.toFixed(2))}).`;

  // El backend también valida, pero bloqueamos antes para dar el error junto al campo.
  const excedeSaldoFavor = (() => {
    if (metodo !== 'SALDO_A_FAVOR') return false;
    try { return new Decimal(monto).gt(topeSaldoFavor); } catch { return false; }
  })();

  async function onSubmit(values: Form) {
    if (values.metodoPago === 'SALDO_A_FAVOR' && new Decimal(values.monto).gt(topeSaldoFavor)) {
      setError('monto', { message: mensajeTope });
      return;
    }
    try {
      // Convertimos fecha YYYY-MM-DD a ISO datetime: el schema del backend
      // exige z.string().datetime(). fechaSVToIso ancla a medianoche El
      // Salvador (igual que el resto de fechas calendario del sistema) — antes
      // anclaba a mediodia UTC, lo que hacia que un pago de "hoy" quedara
      // fuera de un filtro "hasta: hoy" (ver PagosFilters.tsx, que ya filtra
      // con fechaSVToIso desde antes).
      const fechaIso = fechaSVToIso(values.fecha);
      await crear.mutateAsync({
        facturaId,
        data: { ...values, fecha: fechaIso },
      });
      if (onSuccess) onSuccess();
      else if (onClose) onClose();
    } catch (err) {
      const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
      const msg = anyErr?.response?.data?.error?.message;
      if (msg) setError('monto', { message: msg });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="bg-bg-sunken border border-bd rounded-md p-4 space-y-3 mb-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-tx">Registrar pago</h4>
        {onClose && (
          <button type="button" onClick={onClose} className="text-tx-3 hover:text-tx" title="Cerrar">
            <Icon name="x" size={14} />
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div>
          <label className="block text-xs text-tx-3 mb-1">Monto</label>
          <input
            type="text"
            inputMode="decimal"
            {...register('monto')}
            // Bloqueamos a nivel de input cualquier carácter que no sea dígito o
            // punto. inputMode="decimal" ya muestra teclado numérico en móvil;
            // esto cubre el caso de teclado físico y de pegado. La validación
            // de formato (1 punto, máx 2 decimales) sigue corriendo en Zod.
            onBeforeInput={(e) => {
              const data = (e.nativeEvent as InputEvent).data;
              if (data && !/^[\d.]+$/.test(data)) e.preventDefault();
            }}
            className="w-full px-2 py-1.5 rounded border border-bd bg-bg font-mono"
          />
          {errors.monto && <p className="text-xs text-danger mt-1">{errors.monto.message}</p>}
          {!errors.monto && excedeSaldoFavor && (
            <p className="text-xs text-danger mt-1">{mensajeTope}</p>
          )}
        </div>
        <div>
          <label className="block text-xs text-tx-3 mb-1">Fecha</label>
          <input
            type="date"
            {...register('fecha')}
            className="w-full px-2 py-1.5 rounded border border-bd bg-bg font-mono"
          />
          {errors.fecha && <p className="text-xs text-danger mt-1">{errors.fecha.message}</p>}
        </div>
        <div>
          <label className="block text-xs text-tx-3 mb-1">Método</label>
          <select {...register('metodoPago')} className="w-full px-2 py-1.5 rounded border border-bd bg-bg">
            {METODOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            {hayCredito && (
              <option value="SALDO_A_FAVOR">Saldo a favor (disponible {formatCurrency(saldoFavor.toFixed(2))})</option>
            )}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs text-tx-3 mb-1">Referencia</label>
          <input
            type="text"
            placeholder="N° transferencia, cheque…"
            {...register('referencia')}
            className="w-full px-2 py-1.5 rounded border border-bd bg-bg"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs text-tx-3 mb-1">Notas</label>
          <textarea
            rows={2}
            {...register('notas')}
            className="w-full px-2 py-1.5 rounded border border-bd bg-bg text-sm"
          />
          {errors.notas && <p className="text-xs text-danger mt-1">{errors.notas.message}</p>}
        </div>
      </div>
      {sobrepago && metodo !== 'SALDO_A_FAVOR' && (
        <div className="flex items-center gap-2 bg-warn-soft text-warn text-xs rounded-md px-3 py-2">
          <Icon name="alertTriangle" size={12} />
          <span>El monto supera el saldo pendiente ({formatCurrency(saldoPendiente)}). Se registrará igual y la factura quedará en sobrepago.</span>
        </div>
      )}
      <ConfirmRow
        message="¿Registrar este pago? El saldo de la factura se recalculará."
        confirmLabel={crear.isPending ? 'Guardando…' : 'Registrar pago'}
        variant="primary"
        onCancel={onClose ?? onSuccess ?? (() => {})}
        onConfirm={handleSubmit(onSubmit)}
        confirmDisabled={excedeSaldoFavor}
      />
    </form>
  );
}
