'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Decimal from 'decimal.js';
import { toast } from 'sonner';
import { Icon } from '@/components/ui/Icon';
import { FormSection } from '@/components/ui/FormSection';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmRow } from '@/components/ui/ConfirmRow';
import {
  AjustePreviewPanel,
  LABEL_DESTINO,
  textoRuta,
  type EstadoPreview,
} from '@/components/cotizaciones/ajuste/AjustePreviewPanel';
import { usePreviewAjuste, useAplicarAjuste } from '@/hooks/use-ajustes';
import { fechaSVToIso, formatCurrency } from '@/lib/utils';
import type {
  AjusteInput,
  Cotizacion,
  CotizacionItem,
  DestinoExcedente,
  ItemAjusteInput,
  PeriodoItem,
  PreviewAjuste,
  ResultadoAjuste,
  RolUsuario,
} from '@/types/api';

export const ROLES_AJUSTE: RolUsuario[] = ['ADMIN', 'GERENTE', 'OPERADOR'];

const PERIODOS: { value: PeriodoItem; label: string }[] = [
  { value: 'DIA', label: 'Día' },
  { value: 'SEMANA', label: 'Semana' },
  { value: 'QUINCENA', label: 'Quincena' },
  { value: 'MES', label: 'Mes' },
  { value: 'CUSTOM', label: 'Personalizado' },
];

const DEBOUNCE_PREVIEW_MS = 400;
// El motivo no afecta el cálculo: un placeholder fijo evita re-calcular la preview en cada tecla del motivo.
const MOTIVO_PREVIEW = 'Vista previa de ajuste de renta';

const enteroPositivo = z
  .number({ message: 'Requerido' })
  .int('Debe ser un número entero')
  .min(1, 'Mínimo 1');

// Espeja ajusteSchema del backend; las unidades máximas dependen de cada ítem original, por eso el schema se arma por cotización.
function crearAjusteSchema(unidadesOriginales: Map<string, number>) {
  return z
    .object({
      items: z.array(
        z.object({
          id: z.string(),
          cantidadUnidades: enteroPositivo,
          cantidadDias: enteroPositivo,
          periodo: z.enum(['DIA', 'SEMANA', 'QUINCENA', 'MES', 'CUSTOM']),
          periodoCustomLabel: z.string().max(50, 'Máximo 50 caracteres'),
          tarifaAplicada: z
            .string()
            .regex(/^\d+(\.\d{1,2})?$/, 'Usa el formato 0.00 (máximo 2 decimales)')
            .refine((v) => /[1-9]/.test(v), 'La tarifa debe ser mayor a 0'),
        }),
      ),
      periodoRentaInicio: z.string().min(1, 'La fecha de inicio es requerida'),
      periodoRentaFin: z.string().min(1, 'La fecha de fin es requerida'),
      motivo: z
        .string()
        .trim()
        .min(10, 'El motivo debe tener al menos 10 caracteres')
        .max(500, 'Máximo 500 caracteres'),
      destinoExcedente: z.enum(['DEVOLUCION', 'SALDO_A_FAVOR']),
    })
    .superRefine((data, ctx) => {
      data.items.forEach((it, i) => {
        const max = unidadesOriginales.get(it.id);
        if (max !== undefined && it.cantidadUnidades > max) {
          ctx.addIssue({
            code: 'custom',
            path: ['items', i, 'cantidadUnidades'],
            message: `Máximo ${max} (no se pueden aumentar unidades)`,
          });
        }
      });
      // YYYY-MM-DD compara bien como string.
      if (data.periodoRentaInicio && data.periodoRentaFin && data.periodoRentaFin < data.periodoRentaInicio) {
        ctx.addIssue({
          code: 'custom',
          path: ['periodoRentaFin'],
          message: 'La fecha fin debe ser igual o posterior al inicio',
        });
      }
    });
}

type AjusteSchema = ReturnType<typeof crearAjusteSchema>;
type FormValues = z.infer<AjusteSchema>;
type ItemForm = FormValues['items'][number];

function labelCustomNormalizado(periodo: PeriodoItem, label: string | null): string | null {
  return periodo === 'CUSTOM' ? (label ?? '').trim() || null : null;
}

function itemCambio(orig: CotizacionItem, it: ItemForm): boolean {
  return (
    it.cantidadUnidades !== orig.cantidadUnidades ||
    it.cantidadDias !== orig.cantidadDias ||
    it.periodo !== orig.periodo ||
    labelCustomNormalizado(it.periodo, it.periodoCustomLabel) !==
      labelCustomNormalizado(orig.periodo, orig.periodoCustomLabel) ||
    !new Decimal(it.tarifaAplicada).eq(orig.tarifaAplicada)
  );
}

// Solo se envían los ítems modificados: el backend recalcula el subtotal de lo que recibe y un ítem intacto podría variar por redondeo.
function construirInput(
  originales: Map<string, CotizacionItem>,
  data: FormValues,
): Omit<AjusteInput, 'motivo' | 'destinoExcedente'> | null {
  const items: ItemAjusteInput[] = data.items
    .filter((it) => {
      const orig = originales.get(it.id);
      return orig ? itemCambio(orig, it) : false;
    })
    .map((it) => ({
      id: it.id,
      cantidadUnidades: it.cantidadUnidades,
      cantidadDias: it.cantidadDias,
      periodo: it.periodo,
      periodoCustomLabel: labelCustomNormalizado(it.periodo, it.periodoCustomLabel),
      tarifaAplicada: new Decimal(it.tarifaAplicada).toFixed(2),
    }));
  if (items.length === 0) return null;
  return {
    periodoRentaInicio: fechaSVToIso(data.periodoRentaInicio),
    periodoRentaFin: fechaSVToIso(data.periodoRentaFin),
    items,
  };
}

function extraerError(err: unknown): { code: string | null; message: string } {
  const e = err as { response?: { data?: { error?: { code?: string; message?: string } } } };
  return {
    code: e?.response?.data?.error?.code ?? null,
    message: e?.response?.data?.error?.message ?? 'No se pudo calcular la vista previa del ajuste.',
  };
}

function notificarResultado(res: ResultadoAjuste) {
  const numero = res.ajuste.numero;
  // Si la emisión quedó pendiente, el mensaje de NC emitida sería falso aunque MH haya rechazado la anulación.
  if (res.estadoFiscal === 'PENDIENTE_EMISION') {
    // Sin error, el documento quedó PROCESANDO en Hacienda: no falló, se confirma al sincronizar.
    if (!res.errorEmision) {
      toast.info(`Ajuste ${numero} aplicado. El documento está en proceso en Hacienda; el estado se actualizará al sincronizar.`);
      return;
    }
    toast.warning(
      `El ajuste se aplicó pero la emisión falló: ${res.errorEmision}. Emití el DTE desde la factura.`,
    );
    return;
  }
  if (res.mensajeMH) {
    toast.info(`Hacienda no permitió anular el DTE: ${res.mensajeMH}. Se emitió nota de crédito.`);
    return;
  }
  const detalle: Record<ResultadoAjuste['rutaEfectiva'], string> = {
    SIN_FACTURA: 'La cotización se actualizó.',
    SIN_DTE: 'Se actualizaron la cotización y la factura.',
    REEMISION: 'Se anuló el DTE anterior y se emitió uno nuevo.',
    NOTA_CREDITO: 'Se emitió la nota de crédito.',
  };
  toast.success(`Ajuste ${numero} aplicado. ${detalle[res.rutaEfectiva]}`);
}

type Props = {
  cotizacion: Cotizacion;
  fechaInicioDefault: string;
  fechaFinDefault: string;
};

export function AjusteRentaForm({ cotizacion, fechaInicioDefault, fechaFinDefault }: Props) {
  const router = useRouter();
  const { mutateAsync: calcularPreview } = usePreviewAjuste(cotizacion.id);
  const aplicar = useAplicarAjuste(cotizacion.id);
  // Guarda la clave de la preview confirmada: si el input cambia, el resumen deja de ser válido y se oculta.
  const [claveConfirmando, setClaveConfirmando] = useState<string | null>(null);

  // Las piezas de un cuerpo van a $0 y no tienen precio propio: el ajuste se hace sobre el cuerpo.
  const itemsAjustables = useMemo(
    () => cotizacion.items.filter((it) => !it.cuerpoItemPadreId),
    [cotizacion.items],
  );
  const originales = useMemo(
    () => new Map(itemsAjustables.map((it) => [it.id, it])),
    [itemsAjustables],
  );
  const schema = useMemo(
    () => crearAjusteSchema(new Map(itemsAjustables.map((it) => [it.id, it.cantidadUnidades]))),
    [itemsAjustables],
  );

  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      items: itemsAjustables.map((it) => ({
        id: it.id,
        cantidadUnidades: it.cantidadUnidades,
        cantidadDias: it.cantidadDias,
        periodo: it.periodo,
        periodoCustomLabel: it.periodoCustomLabel ?? '',
        tarifaAplicada: new Decimal(it.tarifaAplicada).toFixed(2),
      })),
      periodoRentaInicio: fechaInicioDefault,
      periodoRentaFin: fechaFinDefault,
      motivo: '',
      destinoExcedente: 'DEVOLUCION',
    },
  });

  const valores = useWatch({ control });
  const parseado = schema.safeParse({ ...valores, motivo: MOTIVO_PREVIEW });
  const input = parseado.success ? construirInput(originales, parseado.data) : null;
  const sinCambios = parseado.success && input === null;
  // La clave serializada evita disparar la preview si el usuario solo cambió el destino del excedente.
  const claveInput = input ? JSON.stringify(input) : null;
  const destino: DestinoExcedente = valores.destinoExcedente ?? 'DEVOLUCION';

  const [resultado, setResultado] = useState<
    | { clave: string; ok: true; data: PreviewAjuste }
    | { clave: string; ok: false; code: string | null; message: string }
    | null
  >(null);
  const claveVigente = useRef<string | null>(null);
  const enviando = useRef(false);

  useEffect(() => {
    claveVigente.current = claveInput;
    if (!claveInput) return;
    const clave = claveInput;
    const t = setTimeout(() => {
      calcularPreview({ ...(JSON.parse(clave) as Omit<AjusteInput, 'motivo'>), motivo: MOTIVO_PREVIEW }).then(
        (data) => {
          // Respuestas de requests anteriores se descartan: solo cuenta la del último input.
          if (claveVigente.current === clave) setResultado({ clave, ok: true, data });
        },
        (err: unknown) => {
          if (claveVigente.current === clave) setResultado({ clave, ok: false, ...extraerError(err) });
        },
      );
    }, DEBOUNCE_PREVIEW_MS);
    return () => clearTimeout(t);
  }, [claveInput, calcularPreview]);

  let estadoPreview: EstadoPreview;
  if (!parseado.success) estadoPreview = { tipo: 'invalido' };
  else if (sinCambios) estadoPreview = { tipo: 'sin-cambios' };
  else if (!resultado || resultado.clave !== claveInput) estadoPreview = { tipo: 'cargando' };
  else if (resultado.ok) estadoPreview = { tipo: 'ok', preview: resultado.data };
  else estadoPreview = { tipo: 'error', code: resultado.code, message: resultado.message };

  const previewVigente = estadoPreview.tipo === 'ok' ? estadoPreview.preview : null;
  const puedeConfirmar = !!previewVigente && !!input && !aplicar.isPending;
  const confirmando = !!previewVigente && claveConfirmando !== null && claveConfirmando === claveInput;
  const motivoActual = (valores.motivo ?? '').trim();

  async function confirmar(motivo: string) {
    // ConfirmRow no tiene estado deshabilitado y handleSubmit valida de forma asíncrona: el ref frena el doble clic antes de que isPending cambie.
    if (!input || !previewVigente || enviando.current) return;
    enviando.current = true;
    try {
      const res = await aplicar.mutateAsync({
        ...input,
        motivo,
        ...(previewVigente.excedenteEstimado ? { destinoExcedente: destino } : {}),
      });
      notificarResultado(res);
      router.push(`/cotizaciones/${cotizacion.id}`);
    } catch {
      // El hook ya muestra el toast de error; la fila de confirmación queda visible para reintentar.
    } finally {
      enviando.current = false;
    }
  }

  const inputBase = 'w-full px-2 py-1.5 rounded border border-bd bg-bg text-sm';

  return (
    <form
      onSubmit={handleSubmit(() => { if (puedeConfirmar) setClaveConfirmando(claveInput); })}
      className="grid grid-cols-1 lg:grid-cols-3 gap-4"
    >
      <div className="lg:col-span-2">
        <FormSection title="Ítems">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg-sunken text-2xs uppercase tracking-wider text-tx-3">
                <tr>
                  <th className="text-left px-2 py-2 font-medium">Descripción</th>
                  <th className="text-left px-2 py-2 font-medium w-20">Unidades</th>
                  <th className="text-left px-2 py-2 font-medium w-20">Cantidad</th>
                  <th className="text-left px-2 py-2 font-medium w-36">Periodo</th>
                  <th className="text-left px-2 py-2 font-medium w-28">Tarifa</th>
                </tr>
              </thead>
              <tbody>
                {itemsAjustables.map((orig, i) => {
                  const errIt = errors.items?.[i];
                  const periodo = valores.items?.[i]?.periodo ?? orig.periodo;
                  // Mismas reglas que el backend: EQUIPO siempre 1 unidad, la cantidad de cuerpos no se ajusta; SERVICIO y CONSUMIBLE no se rentan por días.
                  const unidadesFijas = orig.tipo === 'EQUIPO' || orig.tipo === 'CUERPO_ANDAMIO';
                  const diasFijos = orig.tipo === 'SERVICIO' || orig.tipo === 'CONSUMIBLE';
                  return (
                    <tr key={orig.id} className="border-t border-bd align-top">
                      <td className="px-2 py-2">
                        <div className="font-medium text-tx">{orig.descripcion}</div>
                        <div className="text-2xs text-tx-3 mt-0.5">
                          Original: {orig.cantidadUnidades} u. × {orig.cantidadDias} · {formatCurrency(orig.subtotal)}
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={1}
                          max={orig.cantidadUnidades}
                          step={1}
                          // readOnly y no disabled: RHF descarta el valor de los campos disabled y el ítem llegaría sin unidades.
                          readOnly={unidadesFijas}
                          aria-disabled={unidadesFijas}
                          {...register(`items.${i}.cantidadUnidades`, { valueAsNumber: true })}
                          className={`${inputBase} font-mono ${unidadesFijas ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                        {errIt?.cantidadUnidades && (
                          <p className="text-xs text-danger mt-1">{errIt.cantidadUnidades.message}</p>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          readOnly={diasFijos}
                          aria-disabled={diasFijos}
                          {...register(`items.${i}.cantidadDias`, { valueAsNumber: true })}
                          className={`${inputBase} font-mono ${diasFijos ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                        {errIt?.cantidadDias && (
                          <p className="text-xs text-danger mt-1">{errIt.cantidadDias.message}</p>
                        )}
                      </td>
                      <td className="px-2 py-2 space-y-1">
                        {/* Los consumibles se venden por unidad: el periodo no aplica y se conserva el original. */}
                        {orig.tipo === 'CONSUMIBLE' ? (
                          <span className="block px-2 py-1.5 text-xs text-tx-3">—</span>
                        ) : (
                          <select {...register(`items.${i}.periodo`)} className={inputBase}>
                            {PERIODOS.map((p) => (
                              <option key={p.value} value={p.value}>{p.label}</option>
                            ))}
                          </select>
                        )}
                        {periodo === 'CUSTOM' && (
                          <input
                            type="text"
                            placeholder="Etiqueta del periodo"
                            {...register(`items.${i}.periodoCustomLabel`)}
                            className={inputBase}
                          />
                        )}
                        {errIt?.periodoCustomLabel && (
                          <p className="text-xs text-danger mt-1">{errIt.periodoCustomLabel.message}</p>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          {...register(`items.${i}.tarifaAplicada`)}
                          onBeforeInput={(e) => {
                            const data = (e.nativeEvent as InputEvent).data;
                            if (data && !/^[\d.]+$/.test(data)) e.preventDefault();
                          }}
                          className={`${inputBase} font-mono`}
                        />
                        {errIt?.tarifaAplicada && (
                          <p className="text-xs text-danger mt-1">{errIt.tarifaAplicada.message}</p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </FormSection>

        <FormSection title="Periodo de renta y motivo">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs text-tx-3 mb-1">Inicio</label>
              <input type="date" {...register('periodoRentaInicio')} className={`${inputBase} font-mono`} />
              {errors.periodoRentaInicio && (
                <p className="text-xs text-danger mt-1">{errors.periodoRentaInicio.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-tx-3 mb-1">Fin</label>
              <input type="date" {...register('periodoRentaFin')} className={`${inputBase} font-mono`} />
              {errors.periodoRentaFin && (
                <p className="text-xs text-danger mt-1">{errors.periodoRentaFin.message}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-tx-3 mb-1">Motivo</label>
              <textarea
                rows={3}
                placeholder="Ej.: el cliente devolvió el equipo antes de lo pactado"
                {...register('motivo')}
                className={inputBase}
              />
              {errors.motivo && <p className="text-xs text-danger mt-1">{errors.motivo.message}</p>}
            </div>
          </div>
        </FormSection>
      </div>

      <div className="space-y-3">
        <AjustePreviewPanel
          estado={estadoPreview}
          destino={destino}
          onDestinoChange={(v) => setValue('destinoExcedente', v)}
        />
        <button
          type="submit"
          disabled={!puedeConfirmar}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50"
        >
          <Icon name="check" size={14} /> Revisar y confirmar
        </button>
      </div>

      {confirmando && previewVigente && (
        <div className="lg:col-span-3">
          {aplicar.isPending ? (
            <div className="flex items-center gap-3 p-4 rounded-lg border border-bd-strong bg-bg-sunken mb-4 text-sm text-tx">
              <Spinner /> Aplicando ajuste…
            </div>
          ) : (
            <ConfirmRow
              variant="primary"
              confirmLabel="Aplicar ajuste"
              onCancel={() => setClaveConfirmando(null)}
              onConfirm={() => { void handleSubmit((data) => confirmar(data.motivo.trim()))(); }}
              message={
                <span className="block space-y-1">
                  <span className="block">
                    Total <span className="font-mono">{formatCurrency(previewVigente.totalAnterior)}</span> →{' '}
                    <span className="font-mono font-semibold">{formatCurrency(previewVigente.totalNuevo)}</span>{' '}
                    (<span className="font-mono text-ok">−{formatCurrency(previewVigente.diferencia)}</span>)
                  </span>
                  {previewVigente.excedenteEstimado && (
                    <span className="block">
                      Excedente <span className="font-mono">{formatCurrency(previewVigente.excedenteEstimado)}</span>:{' '}
                      {LABEL_DESTINO[destino]}
                    </span>
                  )}
                  <span className="block">{textoRuta(previewVigente)}</span>
                  <span className="block text-tx-2">Motivo: {motivoActual}</span>
                  <span className="block text-xs text-tx-3">Esta acción no se puede deshacer.</span>
                </span>
              }
            />
          )}
        </div>
      )}
    </form>
  );
}
