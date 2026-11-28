'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '@/lib/api';
import type {
  ApiResponse,
  AjusteInput,
  AjusteCotizacion,
  PreviewAjuste,
  ResultadoAjuste,
} from '@/types/api';

function extractErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
  return anyErr?.response?.data?.error?.message ?? fallback;
}

type FiltroAjustes = { cotizacionId: string } | { facturaId: string };

export function useAjustes(filtro: FiltroAjustes) {
  const cotizacionId = 'cotizacionId' in filtro ? filtro.cotizacionId : undefined;
  const facturaId = 'facturaId' in filtro ? filtro.facturaId : undefined;
  const url = cotizacionId
    ? `/cotizaciones/${cotizacionId}/ajustes`
    : `/facturas/${facturaId}/ajustes`;
  return useQuery({
    queryKey: ['ajustes', filtro],
    queryFn: () =>
      api.get<ApiResponse<AjusteCotizacion[]>>(url).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    enabled: !!(cotizacionId ?? facturaId),
  });
}

export function usePreviewAjuste(cotizacionId: string) {
  return useMutation({
    mutationFn: (data: AjusteInput) =>
      api
        .post<ApiResponse<PreviewAjuste>>(`/cotizaciones/${cotizacionId}/ajustes/preview`, data)
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    // Sin toast de error: los 422 (p. ej. AJUSTE_NO_REDUCE) son esperables mientras se edita y la página los muestra inline.
  });
}

export function useAplicarAjuste(cotizacionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AjusteInput) =>
      api
        .post<ApiResponse<ResultadoAjuste>>(`/cotizaciones/${cotizacionId}/ajustes`, data)
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['cotizacion', cotizacionId] });
      qc.invalidateQueries({ queryKey: ['cotizaciones'] });
      // El ajuste puede anular/reemitir el DTE y generar NC, así que la factura también cambia.
      if (res.ajuste.facturaId) {
        qc.invalidateQueries({ queryKey: ['factura', res.ajuste.facturaId] });
      }
      qc.invalidateQueries({ queryKey: ['facturas'] });
      qc.invalidateQueries({ queryKey: ['ajustes'] });
      qc.invalidateQueries({ queryKey: ['notas-credito'] });
      qc.invalidateQueries({ queryKey: ['saldo-favor'] });
      qc.invalidateQueries({ queryKey: ['devoluciones'] });
      // Sin toast de éxito: el resultado fiscal varía por ruta y la página muestra el mensaje específico.
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo aplicar el ajuste de renta.'));
    },
  });
}
