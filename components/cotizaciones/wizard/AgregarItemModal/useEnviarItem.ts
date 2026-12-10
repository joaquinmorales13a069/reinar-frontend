'use client';

import { useAgregarItemCotizacion } from '@/hooks/use-cotizaciones';
import type { AgregarItemDto } from '@/types/api';
import type { TabChildProps } from './index';

// El ajuste de renta acumula los ítems nuevos en un borrador local: solo se guardan al confirmar el ajuste completo.
export function useEnviarItem({ cotizacionId, onAdded, onAgregarLocal }: TabChildProps) {
  const agregar = useAgregarItemCotizacion();

  async function enviar(dto: AgregarItemDto, descripcion: string) {
    if (onAgregarLocal) {
      onAgregarLocal(dto, descripcion);
    } else {
      await agregar.mutateAsync({ id: cotizacionId, data: dto });
    }
    onAdded();
  }

  return { enviar, isPending: agregar.isPending };
}
