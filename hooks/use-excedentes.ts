'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '@/lib/api';
import type {
  ApiResponse,
  PaginatedResponse,
  DevolucionCliente,
  FiltrosDevoluciones,
  RealizarDevolucionDto,
  SaldoFavor,
} from '@/types/api';

function extractErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as { response?: { data?: { error?: { message?: string } } } };
  return anyErr?.response?.data?.error?.message ?? fallback;
}

export function useSaldoFavor(clienteId: string | null | undefined) {
  return useQuery({
    queryKey: ['saldo-favor', clienteId],
    queryFn: () =>
      api.get<ApiResponse<SaldoFavor>>(`/excedentes/clientes/${clienteId}/saldo-favor`).then((r) => {
        if (!r.data.success) throw new Error(r.data.error.message);
        return r.data.data;
      }),
    enabled: !!clienteId,
  });
}

export function useDevoluciones(filtros: FiltrosDevoluciones = {}) {
  return useQuery({
    queryKey: ['devoluciones', filtros],
    queryFn: () =>
      api
        .get<PaginatedResponse<DevolucionCliente>>('/excedentes/devoluciones', { params: filtros })
        .then((r) => r.data),
  });
}

export function useRealizarDevolucion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: RealizarDevolucionDto }) =>
      api
        .patch<ApiResponse<DevolucionCliente>>(`/excedentes/devoluciones/${id}/realizar`, data)
        .then((r) => {
          if (!r.data.success) throw new Error(r.data.error.message);
          return r.data.data;
        }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devoluciones'] });
      toast.success('Devolución registrada.');
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'No se pudo registrar la devolución.'));
    },
  });
}
