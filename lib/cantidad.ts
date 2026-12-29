import type { CotizacionItem, TipoItemCotizacion } from '@/types/api';

// Espeja lib/cantidad.ts del backend: solo los servicios se miden (m², km); lo demás descuenta inventario.
export function cantidadValida(tipo: TipoItemCotizacion, texto: string): boolean {
  return tipo === 'SERVICIO'
    ? /^\d+(\.\d{1,2})?$/.test(texto) && /[1-9]/.test(texto)
    : /^[1-9]\d*$/.test(texto);
}

export function mensajeCantidad(tipo: TipoItemCotizacion): string {
  return tipo === 'SERVICIO' ? 'Mayor a 0, máximo 2 decimales' : 'Entero, mínimo 1';
}

export function pasoCantidad(tipo: TipoItemCotizacion): { min: number; step: number } {
  return tipo === 'SERVICIO' ? { min: 0.01, step: 0.01 } : { min: 1, step: 1 };
}

const SUPERINDICE: Record<string, string> = { m2: 'm²', m3: 'm³' };

export function textoUnidad(unidad: string | null | undefined): string {
  const u = unidad?.trim() ?? '';
  return SUPERINDICE[u.toLowerCase()] ?? u;
}

export function cantidadConUnidad(it: Pick<CotizacionItem, 'cantidadUnidades' | 'servicio'>): string {
  return `${it.cantidadUnidades} ${textoUnidad(it.servicio?.unidad)}`.trim();
}
