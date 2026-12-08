'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/ui/PageHeader';
import { FormSection } from '@/components/ui/FormSection';
import { Icon } from '@/components/ui/Icon';
import {
  useCrearHerramientaTipo,
  useEditarHerramientaTipo,
} from '@/hooks/use-herramientas';
import { useCategorias } from '@/hooks/use-categorias';
import type { HerramientaTipo } from '@/types/api';

// Replica el schema del backend (herramientas.schemas.ts) — los mensajes en
// español dan feedback inmediato sin esperar al server.
const baseSchema = z.object({
  nombre: z.string().min(1, 'El nombre es obligatorio.'),
  descripcion: z.string().optional(),
  categoriaId: z.string().min(1, 'La categoría es obligatoria.'),
  tarifaDia: z.coerce.number().positive('El precio diario (renta por día) debe ser positivo.'),
  tarifaSemana: z.coerce.number().positive('El precio diario (renta semanal) debe ser positivo.'),
  tarifaMes: z.coerce.number().positive('El precio diario (renta mensual) debe ser positivo.'),
  notas: z.string().optional(),
});

// En creación el código es autogenerado por el backend (según categoría);
// no lo enviamos ni lo validamos en el form.
const crearSchema = baseSchema;

type CrearFormData = z.infer<typeof crearSchema>;
type EditarFormData = z.infer<typeof baseSchema>;

const inputBase =
  'w-full px-3 py-2 text-sm rounded-md border bg-surface text-tx placeholder:text-tx-3 focus:outline-none focus:border-accent transition-colors';
const inputOk = `${inputBase} border-bd`;
const inputErr = `${inputBase} border-danger`;
const labelCls = 'block text-xs font-medium text-tx-2 mb-1';
const errorCls = 'text-xs text-danger mt-1';
const hintCls = 'text-xs text-tx-3 mt-1';

type Props =
  | { mode: 'crear'; tipo?: undefined }
  | { mode: 'editar'; tipo: HerramientaTipo };

export function HerramientaTipoForm(props: Props) {
  const isNew = props.mode === 'crear';
  const router = useRouter();

  const crear = useCrearHerramientaTipo();
  const editar = useEditarHerramientaTipo();

  // Las categorías vienen de la API para que el backend sea la fuente de verdad.
  const { data: categorias } = useCategorias('HERRAMIENTA');

  type FormData = CrearFormData | EditarFormData;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(isNew ? crearSchema : baseSchema) as never,
    defaultValues: isNew
      ? {
          nombre: '',
          categoriaId: '',
          tarifaDia: undefined as unknown as number,
          tarifaSemana: undefined as unknown as number,
          tarifaMes: undefined as unknown as number,
        }
      : {
          nombre: props.tipo.nombre,
          descripcion: props.tipo.descripcion ?? '',
          categoriaId: props.tipo.categoriaId,
          tarifaDia: Number(props.tipo.tarifaDia),
          tarifaSemana: Number(props.tipo.tarifaSemana),
          tarifaMes: Number(props.tipo.tarifaMes),
          notas: props.tipo.notas ?? '',
        },
  });

  function aplicarErroresApi(err: unknown) {
    const anyErr = err as {
      response?: { data?: { error?: { details?: { path: string; message: string }[] } } };
    };
    const details = anyErr?.response?.data?.error?.details;
    if (!details?.length) return;
    for (const d of details) {
      setError(d.path as keyof FormData, { type: 'server', message: d.message });
    }
  }

  async function onSubmit(values: FormData) {
    try {
      if (isNew) {
        const v = values as CrearFormData;
        const tipo = await crear.mutateAsync({
          // El backend autogenera el código según la categoría (prefijoCodigo + secuencia).
          nombre: v.nombre,
          descripcion: v.descripcion || undefined,
          categoriaId: v.categoriaId,
          tarifaDia: v.tarifaDia,
          tarifaSemana: v.tarifaSemana,
          tarifaMes: v.tarifaMes,
          notas: v.notas || undefined,
        });
        router.push(`/herramientas/tipos/${tipo.id}`);
      } else {
        const v = values as EditarFormData;
        await editar.mutateAsync({
          id: props.tipo.id,
          data: {
            nombre: v.nombre,
            descripcion: v.descripcion || undefined,
            categoriaId: v.categoriaId,
            tarifaDia: v.tarifaDia,
            tarifaSemana: v.tarifaSemana,
            tarifaMes: v.tarifaMes,
            notas: v.notas || undefined,
          },
        });
        router.push(`/herramientas/tipos/${props.tipo.id}`);
      }
    } catch (err) {
      aplicarErroresApi(err);
    }
  }

  return (
    <form className="max-w-3xl" onSubmit={handleSubmit(onSubmit)}>
      <PageHeader
        title={isNew ? 'Nuevo tipo de herramienta' : `Editar — ${props.tipo.nombre}`}
        subtitle={
          isNew
            ? 'Registrá un tipo de herramienta. Luego podrás agregar unidades físicas.'
            : 'Modificá los datos del tipo.'
        }
        back
        backLabel={isNew ? 'Herramientas' : `Tipo ${props.tipo.codigo}`}
        onBack={() =>
          router.push(isNew ? '/herramientas?tab=tipos' : `/herramientas/tipos/${props.tipo.id}`)
        }
      />

      <FormSection title="Información general">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {isNew ? (
            <div>
              <label className={labelCls}>Código</label>
              <input
                className={`${inputOk} font-mono`}
                value=""
                placeholder="Se generará automáticamente"
                readOnly
                disabled
              />
              <p className={hintCls}>El código se asigna al guardar, según la categoría.</p>
            </div>
          ) : (
            <div>
              <label className={labelCls}>Código</label>
              <input
                className={`${inputOk} font-mono`}
                value={props.tipo.codigo}
                readOnly
                disabled
              />
              <p className={hintCls}>El código no se modifica una vez creado.</p>
            </div>
          )}

          <div>
            <label className={labelCls}>Categoría *</label>
            <select
              className={(errors as Record<string, unknown>).categoriaId ? inputErr : inputOk}
              {...register('categoriaId')}
            >
              <option value="">Seleccioná una categoría…</option>
              {categorias?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            {(errors as Record<string, { message?: string }>).categoriaId && (
              <p className={errorCls}>{(errors as Record<string, { message?: string }>).categoriaId.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Nombre *</label>
            <input
              className={errors.nombre ? inputErr : inputOk}
              placeholder="Ej. Manguera de 100 ft"
              {...register('nombre')}
            />
            {errors.nombre && <p className={errorCls}>{errors.nombre.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Descripción</label>
            <textarea
              className={inputOk}
              rows={2}
              placeholder="Descripción opcional del tipo."
              {...register('descripcion')}
            />
          </div>
        </div>
      </FormSection>

      <FormSection title="Tarifas">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Precio diario — renta por día (USD) *</label>
            <input
              className={errors.tarifaDia ? inputErr : `${inputOk} font-mono`}
              type="number"
              step="0.01"
              placeholder="15.00"
              {...register('tarifaDia')}
            />
            {errors.tarifaDia && <p className={errorCls}>{errors.tarifaDia.message}</p>}
          </div>
          <div>
            <label className={labelCls}>Precio diario — renta semanal (USD) *</label>
            <input
              className={errors.tarifaSemana ? inputErr : `${inputOk} font-mono`}
              type="number"
              step="0.01"
              placeholder="12.00"
              {...register('tarifaSemana')}
            />
            {errors.tarifaSemana && <p className={errorCls}>{errors.tarifaSemana.message}</p>}
          </div>
          <div>
            <label className={labelCls}>Precio diario — renta mensual (USD) *</label>
            <input
              className={errors.tarifaMes ? inputErr : `${inputOk} font-mono`}
              type="number"
              step="0.01"
              placeholder="10.00"
              {...register('tarifaMes')}
            />
            {errors.tarifaMes && <p className={errorCls}>{errors.tarifaMes.message}</p>}
          </div>
        </div>
        <p className="text-xs text-tx-3 mt-3">
          Cada tramo es un precio por día: la cotización lo multiplica por la cantidad y los días rentados.
        </p>
      </FormSection>

      <FormSection title="Notas internas">
        <textarea
          className={inputOk}
          rows={3}
          placeholder="Observaciones operativas (taller, manejo, etc.)."
          {...register('notas')}
        />
      </FormSection>

      <div className="flex flex-col sm:flex-row gap-2 mt-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center justify-center px-3 py-2 rounded-md border border-bd text-sm text-tx-2 hover:bg-bg-sunken transition-colors"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-accent text-navy text-sm font-semibold hover:bg-accent-dim transition-colors disabled:opacity-60 disabled:cursor-not-allowed sm:ml-auto"
        >
          <Icon name="check" size={14} />
          {isNew ? 'Crear tipo' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}
