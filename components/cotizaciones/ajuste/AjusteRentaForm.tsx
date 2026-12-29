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
import { Badge } from '@/components/ui/Badge';
import {
  AjustePreviewPanel,
  LABEL_DESTINO,
  diferenciaFirmada,
  textoRuta,
  type EstadoPreview,
} from '@/components/cotizaciones/ajuste/AjustePreviewPanel';
import { AgregarItemModal } from '@/components/cotizaciones/wizard/AgregarItemModal';
import { usePreviewAjuste, useAplicarAjuste } from '@/hooks/use-ajustes';
import { fechaSVToIso, formatCurrency } from '@/lib/utils';
import { llevaPeriodoRenta } from '@/lib/periodo-renta';
import { cantidadConUnidad, cantidadValida, mensajeCantidad, pasoCantidad } from '@/lib/cantidad';
import type {
  AgregarItemDto,
  AjusteInput,
  Cotizacion,
  CotizacionItem,
  DestinoExcedente,
  ItemAjusteInput,
  PeriodoItem,
  PreviewAjuste,
  ResultadoAjuste,
  RolUsuario,
  TipoItemCotizacion,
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

type Tope = { max: number; motivo: 'ya despachado' | 'renovación' };

// Espeja ajusteSchema del backend; solo los ítems ya despachados o renovados tienen tope de unidades, por eso el schema se arma por cotización.
function crearAjusteSchema(topes: Map<string, Tope>, tipos: Map<string, TipoItemCotizacion>) {
  return z
    .object({
      items: z.array(
        z.object({
          id: z.string(),
          cantidadUnidades: z.number({ message: 'Requerido' }),
          cantidadDias: enteroPositivo,
          periodo: z.enum(['DIA', 'SEMANA', 'QUINCENA', 'MES', 'CUSTOM']),
          periodoCustomLabel: z.string().max(50, 'Máximo 50 caracteres'),
          tarifaAplicada: z
            .string()
            .regex(/^\d+(\.\d{1,2})?$/, 'Usa el formato 0.00 (máximo 2 decimales)')
            .refine((v) => /[1-9]/.test(v), 'La tarifa debe ser mayor a 0'),
        }),
      ),
      // Si son obligatorias depende de los ítems que queden: eso se valida fuera del schema.
      periodoRentaInicio: z.string(),
      periodoRentaFin: z.string(),
      motivo: z
        .string()
        .trim()
        .min(10, 'El motivo debe tener al menos 10 caracteres')
        .max(500, 'Máximo 500 caracteres'),
      destinoExcedente: z.enum(['DEVOLUCION', 'SALDO_A_FAVOR']),
    })
    .superRefine((data, ctx) => {
      data.items.forEach((it, i) => {
        const tipo = tipos.get(it.id);
        if (tipo && !cantidadValida(tipo, String(it.cantidadUnidades))) {
          ctx.addIssue({ code: 'custom', path: ['items', i, 'cantidadUnidades'], message: mensajeCantidad(tipo) });
        }
        const tope = topes.get(it.id);
        if (tope && it.cantidadUnidades > tope.max) {
          ctx.addIssue({
            code: 'custom',
            path: ['items', i, 'cantidadUnidades'],
            message: `Máximo ${tope.max} (${tope.motivo})`,
          });
        }
      });
      if (!data.periodoRentaInicio !== !data.periodoRentaFin) {
        ctx.addIssue({
          code: 'custom',
          path: ['periodoRentaFin'],
          message: 'Completá la fecha de inicio y la de fin',
        });
      }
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

// Ítem agregado en el borrador: los campos editables viven como texto para validar lo que el usuario escribe.
type Agregado = { key: string; dto: AgregarItemDto; descripcion: string; unidades: string; dias: string; tarifa: string };

const ENTERO_POSITIVO = /^[1-9]\d*$/;
const DECIMAL_2 = /^\d+(\.\d{1,2})?$/;

function unidadesFijasNuevo(dto: AgregarItemDto) {
  return dto.tipo === 'EQUIPO';
}
function diasFijosNuevo(dto: AgregarItemDto) {
  return dto.tipo === 'SERVICIO' || dto.tipo === 'CONSUMIBLE';
}

// Tarifa vacía = la del catálogo; el CUSTOM no tiene catálogo y la necesita siempre.
function agregadoValido(a: Agregado): boolean {
  const tarifaOk = a.tarifa === ''
    ? a.dto.tipo !== 'CUSTOM'
    : DECIMAL_2.test(a.tarifa) && /[1-9]/.test(a.tarifa);
  return cantidadValida(a.dto.tipo, a.unidades) && ENTERO_POSITIVO.test(a.dias) && tarifaOk;
}

function dtoDeAgregado(a: Agregado): AgregarItemDto {
  const dto = { ...a.dto } as AgregarItemDto & { cantidadUnidades?: number; cantidadDias?: number; tarifaCustom?: string };
  if (!unidadesFijasNuevo(a.dto)) dto.cantidadUnidades = Number(a.unidades);
  if (!diasFijosNuevo(a.dto)) dto.cantidadDias = Number(a.dias);
  if (a.tarifa === '') delete dto.tarifaCustom;
  else dto.tarifaCustom = new Decimal(a.tarifa).toFixed(2);
  return dto as AgregarItemDto;
}

// Solo se envían los ítems modificados: el backend recalcula el subtotal de lo que recibe y un ítem intacto podría variar por redondeo.
function construirInput(
  originales: Map<string, CotizacionItem>,
  data: FormValues,
  eliminados: Set<string>,
  agregados: Agregado[],
  fechasDefault: { inicio: string; fin: string },
): Omit<AjusteInput, 'motivo' | 'destinoExcedente'> | null {
  const items: ItemAjusteInput[] = data.items
    .filter((it) => {
      if (eliminados.has(it.id)) return false;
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
  const fechasCambian = data.periodoRentaInicio !== fechasDefault.inicio || data.periodoRentaFin !== fechasDefault.fin;
  if (items.length === 0 && eliminados.size === 0 && agregados.length === 0 && !fechasCambian) return null;
  return {
    periodoRentaInicio: data.periodoRentaInicio ? fechaSVToIso(data.periodoRentaInicio) : null,
    periodoRentaFin: data.periodoRentaFin ? fechaSVToIso(data.periodoRentaFin) : null,
    items,
    itemsEliminados: [...eliminados],
    itemsAgregados: agregados.map(dtoDeAgregado),
  };
}

function motivoNoEliminable(it: CotizacionItem): string | null {
  if (it.despachado) return 'Ya despachado: devolvelo con un acta de recepción';
  if (it.cotizacionItemOrigenId) return 'Ítem de renovación: no se puede eliminar';
  return null;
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
  const schema = useMemo(() => {
    const topes = new Map<string, Tope>();
    for (const it of itemsAjustables) {
      if (it.despachado) topes.set(it.id, { max: it.cantidadUnidades, motivo: 'ya despachado' });
      else if (it.cotizacionItemOrigenId) topes.set(it.id, { max: it.cantidadUnidades, motivo: 'renovación' });
    }
    return crearAjusteSchema(topes, new Map(itemsAjustables.map((it) => [it.id, it.tipo])));
  }, [itemsAjustables]);
  // El cuerpo carga el precio; sus piezas se listan debajo como referencia de lo que mueve en inventario.
  const piezasPorCuerpo = useMemo(() => {
    const m = new Map<string, CotizacionItem[]>();
    for (const it of cotizacion.items) {
      if (!it.cuerpoItemPadreId) continue;
      m.set(it.cuerpoItemPadreId, [...(m.get(it.cuerpoItemPadreId) ?? []), it]);
    }
    return m;
  }, [cotizacion.items]);

  const [eliminados, setEliminados] = useState<Set<string>>(() => new Set());
  const [agregados, setAgregados] = useState<Agregado[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const siguienteClave = useRef(0);

  function alternarEliminado(id: string) {
    setEliminados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function agregarLocal(dto: AgregarItemDto, descripcion: string) {
    const d = dto as AgregarItemDto & { cantidadUnidades?: number; cantidadDias?: number; tarifaCustom?: string };
    siguienteClave.current += 1;
    setAgregados((prev) => [
      ...prev,
      {
        key: `local-${siguienteClave.current}`,
        dto,
        descripcion,
        unidades: String(d.cantidadUnidades ?? 1),
        dias: String(d.cantidadDias ?? 1),
        tarifa: d.tarifaCustom ?? '',
      },
    ]);
  }

  function editarAgregado(key: string, campo: 'unidades' | 'dias' | 'tarifa', valor: string) {
    setAgregados((prev) => prev.map((a) => (a.key === key ? { ...a, [campo]: valor } : a)));
  }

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
  const agregadosValidos = agregados.every(agregadoValido);
  // Misma regla que el backend: con equipo en renta o en una renovación, el período es obligatorio.
  const exigePeriodo = !!cotizacion.actaEntregaOrigenId || llevaPeriodoRenta({
    esVentaPerdida: cotizacion.esVentaPerdida,
    items: [
      ...cotizacion.items.filter((it) => !eliminados.has(it.id) && !(it.cuerpoItemPadreId && eliminados.has(it.cuerpoItemPadreId))),
      ...agregados.map((a) => a.dto),
    ],
  });
  const faltaPeriodo = exigePeriodo && !valores.periodoRentaInicio && !valores.periodoRentaFin;
  const valido = parseado.success && agregadosValidos && !faltaPeriodo;
  const input = parseado.success && valido
    ? construirInput(originales, parseado.data, eliminados, agregados, { inicio: fechaInicioDefault, fin: fechaFinDefault })
    : null;
  const sinCambios = valido && input === null;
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
  if (!valido) estadoPreview = { tipo: 'invalido' };
  else if (sinCambios) estadoPreview = { tipo: 'sin-cambios' };
  else if (!resultado || resultado.clave !== claveInput) estadoPreview = { tipo: 'cargando' };
  else if (resultado.ok) estadoPreview = { tipo: 'ok', preview: resultado.data };
  else estadoPreview = { tipo: 'error', code: resultado.code, message: resultado.message };

  const previewVigente = estadoPreview.tipo === 'ok' ? estadoPreview.preview : null;
  const puedeConfirmar = !!previewVigente && !!input && !aplicar.isPending;
  const confirmando = !!previewVigente && claveConfirmando !== null && claveConfirmando === claveInput;
  const motivoActual = (valores.motivo ?? '').trim();
  const resumenItems = input
    ? [
        input.items.length > 0 ? `${input.items.length} editado${input.items.length === 1 ? '' : 's'}` : null,
        agregados.length > 0 ? `${agregados.length} agregado${agregados.length === 1 ? '' : 's'}` : null,
        eliminados.size > 0 ? `${eliminados.size} eliminado${eliminados.size === 1 ? '' : 's'}` : null,
      ].filter(Boolean).join(' · ')
    : '';
  // La preview identifica los ítems nuevos por su posición en itemsAgregados, no por la clave local del borrador.
  const previewNuevo = (i: number) => previewVigente?.itemsNuevos.find((n) => n.clave === `nuevo-${i}`);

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
                  <th className="text-left px-2 py-2 font-medium w-28">Unidades</th>
                  <th className="text-left px-2 py-2 font-medium w-20">Cantidad</th>
                  <th className="text-left px-2 py-2 font-medium w-36">Periodo</th>
                  <th className="text-left px-2 py-2 font-medium w-28">Tarifa</th>
                  <th className="px-2 py-2 w-10" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {itemsAjustables.map((orig, i) => {
                  const errIt = errors.items?.[i];
                  const periodo = valores.items?.[i]?.periodo ?? orig.periodo;
                  const eliminado = eliminados.has(orig.id);
                  const noEliminable = motivoNoEliminable(orig);
                  const piezas = piezasPorCuerpo.get(orig.id) ?? [];
                  // Mismas reglas que el backend: EQUIPO siempre 1 unidad, los cuerpos ya despachados o renovados no cambian de cantidad; SERVICIO y CONSUMIBLE no se rentan por días.
                  const unidadesFijas = eliminado || orig.tipo === 'EQUIPO'
                    || (orig.tipo === 'CUERPO_ANDAMIO' && (!!orig.despachado || !!orig.cotizacionItemOrigenId));
                  const diasFijos = eliminado || orig.tipo === 'SERVICIO' || orig.tipo === 'CONSUMIBLE';
                  const tope = orig.despachado || orig.cotizacionItemOrigenId ? orig.cantidadUnidades : undefined;
                  return (
                    <tr key={orig.id} className={`border-t border-bd align-top ${eliminado ? 'opacity-60' : ''}`}>
                      <td className="px-2 py-2">
                        <div className={`font-medium text-tx ${eliminado ? 'line-through' : ''}`}>{orig.descripcion}</div>
                        <div className="text-2xs text-tx-3 mt-0.5">
                          {eliminado ? 'Se eliminará' : `Original: ${orig.servicio ? cantidadConUnidad(orig) : `${orig.cantidadUnidades} u.`} × ${orig.cantidadDias} · ${formatCurrency(orig.subtotal)}`}
                        </div>
                        {piezas.length > 0 && (
                          <div className="text-2xs text-tx-3 mt-0.5">
                            Piezas: {piezas.map((p) => `${p.descripcion} ×${p.cantidadUnidades}`).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          {...pasoCantidad(orig.tipo)}
                          max={tope}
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
                          readOnly={eliminado}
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
                      <td className="px-2 py-2 text-right">
                        {eliminado ? (
                          <button
                            type="button"
                            onClick={() => alternarEliminado(orig.id)}
                            className="text-xs text-accent hover:underline whitespace-nowrap"
                          >
                            Deshacer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => alternarEliminado(orig.id)}
                            disabled={!!noEliminable}
                            title={noEliminable ?? 'Eliminar ítem'}
                            aria-label={`Eliminar ${orig.descripcion}`}
                            className="inline-flex items-center justify-center w-7 h-7 rounded text-tx-3 hover:bg-bg-sunken hover:text-danger disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-tx-3"
                          >
                            <Icon name="x" size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {agregados.map((a, i) => {
                  const nuevo = previewNuevo(i);
                  const unidadesFijas = unidadesFijasNuevo(a.dto);
                  const diasFijos = diasFijosNuevo(a.dto);
                  const periodo = 'periodo' in a.dto ? a.dto.periodo : undefined;
                  return (
                    <tr key={a.key} className="border-t border-bd align-top bg-accent-soft/40">
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-tx">{a.descripcion}</span>
                          <Badge status="Nuevo" kind="accent" />
                        </div>
                        <div className="text-2xs text-tx-3 mt-0.5">
                          {nuevo ? `Subtotal ${formatCurrency(nuevo.subtotal)}` : 'Subtotal al calcular la vista previa'}
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          {...pasoCantidad(a.dto.tipo)}
                          readOnly={unidadesFijas}
                          aria-disabled={unidadesFijas}
                          value={a.unidades}
                          onChange={(e) => editarAgregado(a.key, 'unidades', e.target.value)}
                          className={`${inputBase} font-mono ${unidadesFijas ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                        {!cantidadValida(a.dto.tipo, a.unidades) && (
                          <p className="text-xs text-danger mt-1">{mensajeCantidad(a.dto.tipo)}</p>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          readOnly={diasFijos}
                          aria-disabled={diasFijos}
                          value={a.dias}
                          onChange={(e) => editarAgregado(a.key, 'dias', e.target.value)}
                          className={`${inputBase} font-mono ${diasFijos ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                        {!ENTERO_POSITIVO.test(a.dias) && <p className="text-xs text-danger mt-1">Mínimo 1</p>}
                      </td>
                      <td className="px-2 py-2">
                        <span className="block px-2 py-1.5 text-xs text-tx-2">
                          {periodo ? (PERIODOS.find((p) => p.value === periodo)?.label ?? periodo) : '—'}
                        </span>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={a.tarifa}
                          placeholder={nuevo?.tarifaAplicada ?? 'Catálogo'}
                          onChange={(e) => editarAgregado(a.key, 'tarifa', e.target.value)}
                          className={`${inputBase} font-mono`}
                        />
                        {!agregadoValido(a) && (a.tarifa !== '' || a.dto.tipo === 'CUSTOM') && (
                          <p className="text-xs text-danger mt-1">Usa el formato 0.00, mayor a 0</p>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setAgregados((prev) => prev.filter((x) => x.key !== a.key))}
                          title="Quitar ítem nuevo"
                          aria-label={`Quitar ${a.descripcion}`}
                          className="inline-flex items-center justify-center w-7 h-7 rounded text-tx-3 hover:bg-bg-sunken hover:text-danger"
                        >
                          <Icon name="x" size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={() => setModalAbierto(true)}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm border border-bd text-tx-2 hover:bg-bg-sunken hover:text-tx"
          >
            <Icon name="plus" size={13} /> Agregar ítem
          </button>
        </FormSection>

        <FormSection title="Periodo de renta y motivo">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs text-tx-3 mb-1">Inicio</label>
              {/* deps: el error de las fechas vive en "Fin" y RHF solo revalida el campo que cambió. */}
              <input type="date" {...register('periodoRentaInicio', { deps: ['periodoRentaFin'] })} className={`${inputBase} font-mono`} />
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
            {faltaPeriodo && (
              <p className="sm:col-span-2 text-xs text-danger">Indicá el período: la cotización incluye equipo en renta.</p>
            )}
            {!exigePeriodo && (
              <p className="sm:col-span-2 text-xs text-tx-3">Período opcional: no hay equipo en renta. Si lo dejás vacío, no sale en el DTE.</p>
            )}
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
                    (<span className={`font-mono ${diferenciaFirmada(previewVigente.diferencia).clase}`}>{diferenciaFirmada(previewVigente.diferencia).texto}</span>)
                  </span>
                  {resumenItems && <span className="block">Ítems: {resumenItems}</span>}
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

      {modalAbierto && (
        <AgregarItemModal
          cotizacionId={cotizacion.id}
          soloLineasLibres={cotizacion.esVentaPerdida}
          onClose={() => setModalAbierto(false)}
          onAgregarLocal={agregarLocal}
        />
      )}
    </form>
  );
}
