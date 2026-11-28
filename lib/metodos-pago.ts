import type { MetodoPago } from '@/types/api';

export const METODO_PAGO_LABEL: Record<MetodoPago, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  CHEQUE: 'Cheque',
  TARJETA: 'Tarjeta',
  OTRO: 'Otro',
  ANTICIPO: 'Anticipo',
  SALDO_A_FAVOR: 'Saldo a favor',
};
