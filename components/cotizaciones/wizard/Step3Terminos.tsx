'use client';

import Decimal from 'decimal.js';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Icon } from '@/components/ui/Icon';
import { FormSection } from '@/components/ui/FormSection';
import { useActualizarCotizacion } from '@/hooks/use-cotizaciones';
import { step3Schema } from '@/lib/schemas/cotizacion';
import { formatCurrency, isoToFechaSV } from '@/lib/utils';
import { llevaPeriodoRenta } from '@/lib/periodo-renta';
import type { z } from 'zod';
import type { Cotizacion } from '@/types/api';

// Usar el tipo de INPUT del schema (antes de defaults) para que useForm
// no colisione con los campos que tienen .default() en el schema de salida.
type Step3Form = z.input<typeof step3Schema>;

type Props = { cotizacion: Cotizacion; onBack: () => void; onNext: () => void };

export function Step3Terminos({ cotizacion, onBack, onNext }: Props) {
  const actualizar = useActualizarCotizacion();

  // Solo soportamos modo MONTO porque el porcentaje se calculo en backend al
  // momento de generar la factura. Si la cotizacion ya trae depositoMonto
  // persistido lo respetamos; en cualquier otro caso arrancamos en NINGUNO.
  const depositoModoInicial: Step3Form['depositoModo'] =
    cotizacion.depositoMonto ? 'MONTO' : 'NINGUNO';

  const { register, handleSubmit, control, watch, setValue, setError, formState: { errors, isSubmitting } } = useForm<Step3Form>({
    resolver: zodResolver(step3Schema),
    defaultValues: {
      // Llega como string Decimal ("13.00"); con exento el input se desmonta y Zod lo rechazaba en silencio.
      porcentajeIva: Number(cotizacion.porcentajeIva),
      exentoIva: cotizacion.exentoIva,
      requiereFirma: cotizacion.requiereFirma ?? false,
      depositoModo: depositoModoInicial,
      depositoMonto: cotizacion.depositoMonto ? Number(cotizacion.depositoMonto) : null,
      periodoRentaInicio: cotizacion.periodoRentaInicio ? isoToFechaSV(cotizacion.periodoRentaInicio) : '',
      periodoRentaFin: cotizacion.periodoRentaFin ? isoToFechaSV(cotizacion.periodoRentaFin) : '',
      notas: cotizacion.notas,
      notasInternas: cotizacion.notasInternas,
    },
  });

  const modo = watch('depositoModo');
  const depMonto = watch('depositoMonto');
  const iva = watch('porcentajeIva');
  const exento = watch('exentoIva');
  const faltaPeriodo = llevaPeriodoRenta(cotizacion) && !watch('periodoRentaInicio') && !watch('periodoRentaFin');
  // El backend rechaza una renovación sin período: es lo que extiende el acta al aprobarse.
  const esRenovacion = Boolean(cotizacion.actaEntregaOrigenId);

  // Calculos en vivo para que el vendedor vea el contexto del deposito.
  // Recalculamos a partir del subtotal + el IVA del form (no del persistido)
  // para que el total y el porcentaje equivalente reflejen lo que se ve.
  const subtotalDecimal = new Decimal(cotizacion.subtotal);
  const ivaPct = new Decimal(typeof iva === 'number' && !isNaN(iva) ? iva : cotizacion.porcentajeIva);
  // Si está exento, el preview no suma IVA; el backend también lo zeroa al guardar.
  const ivaEfectivo = exento ? new Decimal(0) : ivaPct;
  const totalDecimal = subtotalDecimal
    .mul(new Decimal(100).plus(ivaEfectivo))
    .div(100)
    .toDecimalPlaces(2);

  const porcentajeEquivalente =
    modo === 'MONTO' && depMonto && totalDecimal.greaterThan(0)
      ? new Decimal(depMonto).div(totalDecimal).mul(100).toDecimalPlaces(2)
      : null;

  async function onSubmit(values: Step3Form) {
    if (esRenovacion && !values.periodoRentaInicio) {
      setError('periodoRentaFin', { message: 'Una renovación debe llevar período de renta' }, { shouldFocus: true });
      return;
    }
    await actualizar.mutateAsync({
      id: cotizacion.id,
      data: {
        porcentajeIva: values.porcentajeIva,
        exentoIva: values.exentoIva,
        requiereFirma: values.requiereFirma,
        // '' y no undefined: con undefined el backend conservaba la nota anterior y no se podía vaciar.
        notas: values.notas ?? '',
        notasInternas: values.notasInternas ?? '',
        // La venta por pérdida no muestra el campo: no se manda para no tocarlo.
        ...(!cotizacion.esVentaPerdida && {
          periodoRentaInicio: values.periodoRentaInicio || null,
          periodoRentaFin: values.periodoRentaFin || null,
        }),
        // null y no undefined: con undefined el backend conservaba el depósito anterior.
        depositoMonto: values.depositoModo === 'MONTO' ? values.depositoMonto : null,
      },
    });
    onNext();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <FormSection title="Términos comerciales">
        <div className="grid grid-cols-1 gap-4 md:max-w-md">
          <div>
            <span className="block text-sm font-medium text-tx mb-1.5">IVA</span>
            <div className="rounded-md border border-bd bg-bg-sunken p-3 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-bd accent-accent cursor-pointer"
                  {...register('exentoIva')}
                />
                <span className="text-sm leading-tight">
                  <span className="font-medium text-tx">Exento de IVA</span>
                  <span className="block text-xs text-tx-3 mt-0.5">No se aplica IVA a esta cotización.</span>
                </span>
              </label>

              {exento ? (
                <p className="flex items-center gap-1.5 text-xs text-tx-2">
                  <Icon name="check" size={12} className="text-accent" />
                  IVA en 0% — venta exenta.
                </p>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-tx-2 mb-1">% IVA aplicado</label>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
                    {...register('porcentajeIva', { valueAsNumber: true })}
                  />
                  {errors.porcentajeIva && (
                    <p className="text-xs text-danger mt-1">{errors.porcentajeIva.message}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <p className="text-xs text-tx-3 mt-3">
          El tipo de documento fiscal y el contacto de facturación se eligen al generar la factura.
        </p>
      </FormSection>

      <FormSection title="Depósito (opcional)">
        {/* Total de referencia: ayuda al vendedor a dimensionar el deposito. */}
        <div className="flex items-baseline justify-between mb-3 p-3 bg-bg-sunken rounded-md">
          <span className="text-sm text-tx-2">
            Total de la cotización
            {exento
              ? <span className="ml-2 text-xs text-tx-3">(exento de IVA, sin guardar)</span>
              : !ivaPct.equals(cotizacion.porcentajeIva) && (
                  <span className="ml-2 text-xs text-tx-3">(con IVA {ivaPct.toString()}% sin guardar)</span>
                )
            }
          </span>
          <span className="font-mono text-base font-semibold text-tx">
            {formatCurrency(totalDecimal.toFixed(2))}
          </span>
        </div>

        <Controller
          control={control}
          name="depositoModo"
          render={({ field }) => (
            <div className="flex gap-3 mb-3">
              {(['NINGUNO', 'MONTO'] as const).map((m) => (
                <label key={m} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    checked={field.value === m}
                    onChange={() => {
                      field.onChange(m);
                      // Limpia el residuo del monto al volver a "Sin depósito":
                      // un NaN retenido por RHF bloqueaba el submit con el
                      // error oculto (solo se renderiza en modo MONTO).
                      if (m === 'NINGUNO') setValue('depositoMonto', null);
                    }}
                    className="accent-accent"
                  />
                  {m === 'NINGUNO' ? 'Sin depósito' : 'Monto fijo'}
                </label>
              ))}
            </div>
          )}
        />

        {modo === 'MONTO' && (
          <div className="max-w-xs">
            <label className="block text-sm font-medium text-tx mb-1.5">Monto fijo ($)</label>
            <input
              type="number"
              step="0.01"
              min={0.01}
              className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx font-mono"
              {...register('depositoMonto', {
                // Input vacío → null (valueAsNumber daba NaN, que Zod rechaza).
                setValueAs: (v) => {
                  const n = typeof v === 'number' ? v : parseFloat(v);
                  return Number.isNaN(n) ? null : n;
                },
              })}
            />
            {errors.depositoMonto && (
              <p className="text-xs text-danger mt-1">{errors.depositoMonto.message}</p>
            )}
            {porcentajeEquivalente && (
              <p className="text-xs text-tx-2 mt-2">
                Equivale al <span className="font-mono font-semibold text-tx">{porcentajeEquivalente.toString()}%</span> del total
              </p>
            )}
          </div>
        )}
      </FormSection>

      <FormSection title="PDF de la cotización">
        <label className="flex items-start gap-2.5 cursor-pointer md:max-w-md">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-bd accent-accent cursor-pointer"
            {...register('requiereFirma')}
          />
          <span className="text-sm leading-tight">
            <span className="font-medium text-tx">¿Requiere firma?</span>
            <span className="block text-xs text-tx-3 mt-0.5">Agrega al PDF una página con los espacios de firma del cliente y de REINAR.</span>
          </span>
        </label>
      </FormSection>

      {!cotizacion.esVentaPerdida && (
        <FormSection title="Período de renta">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:max-w-md">
            <div>
              <label htmlFor="periodo-inicio" className="block text-sm font-medium text-tx mb-1.5">Inicio</label>
              <input
                id="periodo-inicio"
                type="date"
                className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx focus:outline-none focus:border-accent"
                {...register('periodoRentaInicio')}
              />
            </div>
            <div>
              <label htmlFor="periodo-fin" className="block text-sm font-medium text-tx mb-1.5">Fin</label>
              <input
                id="periodo-fin"
                type="date"
                className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx focus:outline-none focus:border-accent"
                {...register('periodoRentaFin')}
              />
            </div>
          </div>
          {errors.periodoRentaFin && (
            <p className="text-xs text-danger mt-1.5">{errors.periodoRentaFin.message}</p>
          )}
          <p className="text-xs text-tx-3 mt-2">
            Sale automáticamente en las observaciones de la cotización y pasa a la factura y al DTE. No hace falta escribirlo en las notas.
          </p>
          {faltaPeriodo && !esRenovacion && (
            <p className="flex items-start gap-1.5 text-xs text-warn mt-2">
              <span className="mt-0.5 shrink-0"><Icon name="alertTriangle" size={12} /></span>
              Hay equipos en renta y falta el período. Podés continuar y registrarlo después en la factura.
            </p>
          )}
        </FormSection>
      )}

      <FormSection title="Notas">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-tx mb-1.5">Notas para el cliente</label>
            <textarea
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx focus:outline-none focus:border-accent"
              placeholder="Aclaraciones, exclusiones, etc."
              {...register('notas')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-tx mb-1.5">
              <Icon name="shield" size={12} className="inline mr-1" />
              Notas internas <span className="text-xs text-tx-3 font-normal">(no visibles al cliente)</span>
            </label>
            <textarea
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-md border border-bd bg-bg text-tx focus:outline-none focus:border-accent"
              {...register('notasInternas')}
            />
          </div>
        </div>
      </FormSection>

      <div className="flex justify-between gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-tx-2 border border-bd hover:bg-bg-sunken transition-colors"
          onClick={onBack}
        >
          <Icon name="arrowLeft" size={14} /> Anterior
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim transition-colors disabled:opacity-50"
        >
          Siguiente <Icon name="arrowRight" size={14} />
        </button>
      </div>
    </form>
  );
}
