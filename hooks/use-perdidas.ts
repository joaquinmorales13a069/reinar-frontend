'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { ApiResponse, PerdidaConEstado } from '@/types/api';

function extractErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
  return anyErr?.response?.data?.error?.message ?? fallback;
}

export function usePerdidasCotizacion(cotizacionId: string | null | undefined) {
  return useQuery({
    queryKey: ['perdidas', cotizacionId],
    queryFn: () =>
      api.get<ApiResponse<PerdidaConEstado[]>>(`/cotizaciones/${cotizacionId}/perdidas`).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    enabled: !!cotizacionId,
  });
}

export function useGenerarVentaPerdida() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cotizacionId, perdidaIds }: { cotizacionId: string; perdidaIds: string[] }) =>
      api
        .post<ApiResponse<{ cotizacionId: string; numeroCotizacion: string }>>(
          `/cotizaciones/${cotizacionId}/venta-perdida`,
          { perdidaIds },
        )
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['perdidas'] });
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      qc.invalidateQueries({ queryKey: ['cotizacion'] });
      toast.success(`Cotización de venta ${data.numeroCotizacion} creada.`);
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo generar la cotización de venta.'));
    },
  });
}

export function useNoCobrarPerdida() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; motivo?: string; deshacer?: boolean }) =>
      api.patch<ApiResponse<unknown>>(`/perdidas/${id}/no-cobrar`, body).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['perdidas'] });
      qc.invalidateQueries({ queryKey: ['cotizacion'] });
      qc.invalidateQueries({ queryKey: ['equipos'] });
      qc.invalidateQueries({ queryKey: ['herramientas'] });
      toast.success(vars.deshacer ? 'Pérdida marcada de nuevo como pendiente.' : 'Pérdida marcada como no cobrable.');
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo actualizar la pérdida.'));
    },
  });
}
