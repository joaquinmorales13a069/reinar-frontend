'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '@/lib/api';
import { numeroComercial } from '@/lib/utils';
import type {
  ApiResponse,
  PaginatedResponse,
  Cotizacion,
  CotizacionListItem,
  CrearCotizacionDto,
  ActualizarCotizacionDto,
  AgregarItemDto,
  EditarItemDto,
  EstadoCotizacion,
  FiltrosCotizaciones,
} from '@/types/api';

// Helper duplicado intencionalmente — mismo patrón que use-proyectos.ts, etc.
function extractErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
  return anyErr?.response?.data?.error?.message ?? fallback;
}

function extractErrorCode(err: unknown): string | undefined {
  const anyErr = err as { response?: { data?: { error?: { code?: string } } } };
  return anyErr?.response?.data?.error?.code;
}

// ─── Queries ─────────────────────────────────────────────────────────

export function useCotizaciones(params: FiltrosCotizaciones = {}) {
  return useQuery({
    queryKey: ['cotizaciones', params],
    queryFn: () =>
      api
        .get<PaginatedResponse<CotizacionListItem>>('/cotizaciones', { params })
        .then((r) => r.data),
  });
}

export function useCotizacion(id: string | null | undefined) {
  return useQuery({
    queryKey: ['cotizacion', id],
    queryFn: () =>
      api.get<ApiResponse<Cotizacion>>(`/cotizaciones/${id}`).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    enabled: !!id,
  });
}

// ─── Mutations: cotización ──────────────────────────────────────────

export function useCrearCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CrearCotizacionDto) =>
      api.post<ApiResponse<Cotizacion>>('/cotizaciones', data).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      toast.success('Borrador creado.');
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo crear la cotización.'));
    },
  });
}

export function useCrearVariante() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post<ApiResponse<Cotizacion>>(`/cotizaciones/${id}/variantes`).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    onSuccess: (variante) => {
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      // Prefijo 'cotizacion' invalida también el detalle del origen, cuya
      // tarjeta de variantes debe refrescarse.
      qc.invalidateQueries({ queryKey: ['cotizacion'] });
      toast.success(`Variante ${variante.numeroCotizacion} creada.`);
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo crear la variante.'));
    },
  });
}

export function useActualizarCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ActualizarCotizacionDto }) =>
      api.put<ApiResponse<Cotizacion>>(`/cotizaciones/${id}`, data).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    onSuccess: (cot) => {
      qc.invalidateQueries({ queryKey: ['cotizacion', cot.id] });
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      toast.success('Cambios guardados.');
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudieron guardar los cambios.'));
    },
  });
}

export function useCambiarEstadoCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, estado, confirmarVencida, correos }: { id: string; estado: EstadoCotizacion; confirmarVencida?: boolean; correos?: string[] }) =>
      api
        .patch<ApiResponse<unknown>>(`/cotizaciones/${id}/estado`, {
          estado,
          ...(confirmarVencida ? { confirmarVencida } : {}),
          ...(correos ? { correos } : {}),
        })
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: (_data, { id, estado, correos }) => {
      qc.invalidateQueries({ queryKey: ['cotizacion', id] });
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      // Aprobar genera factura y rentea equipos/herramientas/stock — refrescar todo
      // lo que la UI podría estar mostrando en otro tab abierto.
      if (estado === 'APROBADA') {
        qc.invalidateQueries({ queryKey: ['equipos'] });
        qc.invalidateQueries({ queryKey: ['facturas'] });
        qc.invalidateQueries({ queryKey: ['consumibles'] });
        qc.invalidateQueries({ queryKey: ['piezas'] });
      }
      const msg =
        estado === 'ENVIADA'
          ? correos?.length
            ? `Cotización enviada a ${correos.length} correo(s).`
            : 'Marcada como enviada (sin correo).'
          : estado === 'APROBADA'
            ? 'Cotización aprobada. Ya puedes generar la factura.'
            : 'Cotización rechazada.';
      toast.success(msg);
    },
    onError: (err) => {
      // CONFLICTO_DISPONIBILIDAD (falta de inventario al aprobar) ya se muestra
      // como banner inline accionable en AccionesEstado — no lo duplicamos con
      // un toast. El resto de errores (CONFLICTO_APROBACION, CONSUMIBLE_SIN_STOCK,
      // ANDAMIO_SIN_STOCK, etc.) sí se toastean.
      const code = (err as { response?: { data?: { error?: { code?: string } } } })
        ?.response?.data?.error?.code;
      if (code === 'CONFLICTO_DISPONIBILIDAD') return;
      toast.error(extractErrorMessage(err, 'No se pudo cambiar el estado.'));
    },
  });
}

export function useEliminarCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete<ApiResponse<unknown>>(`/cotizaciones/${id}`).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      qc.invalidateQueries({ queryKey: ['equipos'] });
      toast.success('Borrador eliminado.');
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo eliminar.'));
    },
  });
}

// ─── Mutations: items ───────────────────────────────────────────────

export function useAgregarItemCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    // El backend devuelve la cotización completa (no solo el item creado) para
    // que el frontend hidrate el cache sin un GET adicional. Critico al expandir
    // cuerpos de andamio donde llamamos este hook N veces seguidas.
    mutationFn: ({ id, data }: { id: string; data: AgregarItemDto }) =>
      api
        .post<ApiResponse<Cotizacion>>(`/cotizaciones/${id}/items`, data)
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: (cot, { id, data }) => {
      qc.setQueryData(['cotizacion', id], cot);
      // Si el item afecta inventario reservado, refresca los listados relevantes
      // para que otros tabs del usuario reflejen la nueva disponibilidad. Estos
      // queries no estan en el detalle de la cotizacion, por eso aqui si vale
      // la pena invalidar.
      if (data.tipo === 'EQUIPO') qc.invalidateQueries({ queryKey: ['equipos'] });
      if (data.tipo === 'HERRAMIENTA') qc.invalidateQueries({ queryKey: ['herramientas'] });
    },
    onError: (err, { id }) => {
      const status = (err as { response?: { status?: number } })?.response?.status;
      // 404 al agregar item = la cotizacion en cache no existe en el backend
      // (id stale por refresco/restart/db sucio). Purgamos el cache para
      // forzar al wizard a recuperar estado coherente o salir al listado.
      if (status === 404) {
        qc.removeQueries({ queryKey: ['cotizacion', id] });
        qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      }
      toast.error(extractErrorMessage(err, 'No se pudo agregar el ítem.'));
    },
  });
}

export function useEditarItemCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    // El backend devuelve la cotización completa (no solo el item editado) para
    // que el frontend pueda hidratar el cache con un solo round-trip. Antes
    // invalidábamos y eso disparaba un GET extra por cada edit inline, lo que
    // hacía sentir la sección de ítems lenta.
    mutationFn: ({
      cotizacionId,
      itemId,
      data,
    }: {
      cotizacionId: string;
      itemId: string;
      data: EditarItemDto;
    }) =>
      api
        .patch<ApiResponse<Cotizacion>>(
          `/cotizaciones/${cotizacionId}/items/${itemId}`,
          data,
        )
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: (cot, { cotizacionId }) => {
      qc.setQueryData(['cotizacion', cotizacionId], cot);
    },
    onError: (err) => {
      // CANTIDAD_EXCEDE_ORIGEN se muestra inline junto al input en Step2Items
      // (es un error de validación de negocio, no un fallo de red) — evitamos
      // duplicarlo también como toast.
      if (extractErrorCode(err) === 'CANTIDAD_EXCEDE_ORIGEN') return;
      toast.error(extractErrorMessage(err, 'No se pudo editar el ítem.'));
    },
  });
}

export function useEliminarItemCotizacion() {
  const qc = useQueryClient();
  return useMutation({
    // El backend devuelve la cotizacion completa tras el delete; usamos
    // setQueryData para evitar un GET adicional.
    mutationFn: ({ cotizacionId, itemId }: { cotizacionId: string; itemId: string }) =>
      api
        .delete<ApiResponse<Cotizacion>>(
          `/cotizaciones/${cotizacionId}/items/${itemId}`,
        )
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: (cot, { cotizacionId }) => {
      qc.setQueryData(['cotizacion', cotizacionId], cot);
      // Inventario externo no esta en el detalle de cotizacion; mantenemos
      // invalidaciones para reflejar disponibilidad en otros tabs.
      qc.invalidateQueries({ queryKey: ['equipos'] });
      qc.invalidateQueries({ queryKey: ['herramientas'] });
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo eliminar el ítem.'));
    },
  });
}

// ─── PDF ────────────────────────────────────────────────────────────

export async function descargarCotizacionPdf(id: string, numero: string, letra?: string | null) {
  // El loading toast se descarta cuando llega la respuesta — no aplica onError
  // porque cualquier excepción la captura el caller (que muestra toast.error).
  const toastId = toast.loading('Generando PDF…');
  try {
    const res = await api.get(`/cotizaciones/${id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${numeroComercial(numero)}${letra ? `-${letra}` : ''}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    toast.dismiss(toastId);
  } catch (err) {
    toast.dismiss(toastId);
    toast.error(extractErrorMessage(err, 'No se pudo descargar el PDF.'));
  }
}
