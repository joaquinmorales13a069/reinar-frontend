import type { TipoDTE } from '@/types/api';

export const NOMBRE_COMPLETO_DTE: Record<TipoDTE, string> = {
  FC:              'Factura de Consumidor Final',
  CCF:             'Comprobante de Crédito Fiscal',
  FEX:             'Factura de Exportación',
  SUJETO_EXCLUIDO: 'Factura de Sujeto Excluido',
};

export function nombreDteConSigla(tipo: TipoDTE): string {
  const sigla = tipo === 'SUJETO_EXCLUIDO' ? 'FSE' : tipo;
  return `${NOMBRE_COMPLETO_DTE[tipo]} (${sigla})`;
}
