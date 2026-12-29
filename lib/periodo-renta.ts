import { isoToFechaSV } from '@/lib/utils';
import type { Cotizacion, TipoItemCotizacion } from '@/types/api';

const TIPOS_RENTA: TipoItemCotizacion[] = ['EQUIPO', 'HERRAMIENTA', 'PIEZA_ANDAMIO', 'CUERPO_ANDAMIO'];

const ddMmAaaa = (iso: string) => isoToFechaSV(iso).split('-').reverse().join('/');

// Mismo texto que el backend pone en el PDF de la cotización y en el DTE.
export function textoPeriodoRenta(
  cot: Pick<Cotizacion, 'periodoRentaInicio' | 'periodoRentaFin' | 'esVentaPerdida'>,
): string | null {
  if (cot.esVentaPerdida || !cot.periodoRentaInicio || !cot.periodoRentaFin) return null;
  return `Período de renta: del ${ddMmAaaa(cot.periodoRentaInicio)} al ${ddMmAaaa(cot.periodoRentaFin)}`;
}

// Servicios, consumibles e ítems libres no se rentan: sin inventario de renta no se pide período.
export function llevaPeriodoRenta(cot: { esVentaPerdida: boolean; items: { tipo: TipoItemCotizacion }[] }): boolean {
  return !cot.esVentaPerdida && cot.items.some((i) => TIPOS_RENTA.includes(i.tipo));
}
