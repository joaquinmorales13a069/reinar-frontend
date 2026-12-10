'use client';

import Decimal from 'decimal.js';
import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { formatCurrency } from '@/lib/utils';
import type { DestinoExcedente, PreviewAjuste } from '@/types/api';

export type EstadoPreview =
  | { tipo: 'invalido' }
  | { tipo: 'sin-cambios' }
  | { tipo: 'cargando' }
  | { tipo: 'ok'; preview: PreviewAjuste }
  | { tipo: 'error'; code: string | null; message: string };

// El backend manda diferencia = total anterior − total nuevo: positiva es una rebaja, negativa un aumento.
export function diferenciaFirmada(diferencia: string): { texto: string; clase: string } {
  const d = new Decimal(diferencia);
  if (d.gt(0)) return { texto: `−${formatCurrency(d.toFixed(2))}`, clase: 'text-ok' };
  if (d.lt(0)) return { texto: `+${formatCurrency(d.abs().toFixed(2))}`, clase: 'text-warn' };
  return { texto: formatCurrency('0.00'), clase: 'text-tx-2' };
}

export function textoRuta(p: PreviewAjuste): string {
  const control = p.dte?.controlNumber ?? '—';
  const reduce = new Decimal(p.diferencia).gt(0);
  switch (p.ruta) {
    case 'SIN_FACTURA':
      return 'La cotización se actualizará. Aún no tiene factura.';
    case 'SIN_DTE':
      return 'Se actualizarán la cotización y la factura. No hay DTE emitido.';
    case 'REEMISION_O_NOTA_CREDITO':
      // Sin nota de débito, un aumento solo se respalda re-emitiendo: si Hacienda no deja anular, el ajuste no se aplica.
      if (!reduce) {
        return `Se intentará anular el DTE ${control} y emitir uno nuevo por ${formatCurrency(p.totalNuevo)}. Si Hacienda ya no permite anularlo, el ajuste se cancelará sin cambios.`;
      }
      return `Se intentará anular el DTE ${control} y emitir uno nuevo por ${formatCurrency(p.totalNuevo)}. Si Hacienda ya no permite anularlo, se emitirá una nota de crédito por ${formatCurrency(p.diferencia)}.`;
    case 'NOTA_CREDITO':
      return `Se emitirá una nota de crédito por ${formatCurrency(p.diferencia)} sobre el DTE ${control}.`;
  }
}

export const LABEL_DESTINO: Record<DestinoExcedente, string> = {
  DEVOLUCION: 'Devolución al cliente',
  SALDO_A_FAVOR: 'Saldo a favor',
};

type Props = {
  estado: EstadoPreview;
  destino: DestinoExcedente;
  onDestinoChange: (v: DestinoExcedente) => void;
};

export function AjustePreviewPanel({ estado, destino, onDestinoChange }: Props) {
  return (
    <div className="rounded-lg border border-bd bg-surface p-4 space-y-3">
      <h3 className="text-base font-semibold text-tx">Vista previa</h3>

      {estado.tipo === 'invalido' && (
        <p className="text-sm text-tx-3">Corregí los ítems y las fechas para calcular el ajuste.</p>
      )}
      {estado.tipo === 'sin-cambios' && (
        <p className="text-sm text-tx-3">Modificá, agregá o eliminá al menos un ítem, o cambiá las fechas, para calcular el ajuste.</p>
      )}
      {estado.tipo === 'cargando' && (
        <div className="flex justify-center py-4"><Spinner /></div>
      )}
      {estado.tipo === 'error' && (
        <div className="flex items-start gap-2 rounded-md border border-danger-soft bg-danger-soft text-danger px-3 py-2 text-sm">
          <span className="mt-0.5 shrink-0"><Icon name="x" size={14} /></span>
          <span>{estado.message}</span>
        </div>
      )}

      {estado.tipo === 'ok' && <Resultado preview={estado.preview} destino={destino} onDestinoChange={onDestinoChange} />}
    </div>
  );
}

function Resultado({
  preview,
  destino,
  onDestinoChange,
}: {
  preview: PreviewAjuste;
  destino: DestinoExcedente;
  onDestinoChange: (v: DestinoExcedente) => void;
}) {
  return (
    <>
      <dl className="text-sm space-y-1.5">
        <div className="flex justify-between">
          <dt className="text-tx-3">Total anterior</dt>
          <dd className="font-mono text-tx-2">{formatCurrency(preview.totalAnterior)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-tx-3">Total nuevo</dt>
          <dd className="font-mono font-semibold text-tx">{formatCurrency(preview.totalNuevo)}</dd>
        </div>
        <div className="flex justify-between border-t border-bd pt-1.5">
          <dt className="text-tx-3">Diferencia</dt>
          <dd className={`font-mono ${diferenciaFirmada(preview.diferencia).clase}`}>{diferenciaFirmada(preview.diferencia).texto}</dd>
        </div>
      </dl>

      <div className="flex items-start gap-2 rounded-md border border-bd bg-bg-sunken px-3 py-2 text-sm text-tx">
        <span className="mt-0.5 shrink-0 text-tx-3"><Icon name="info" size={14} /></span>
        <span>{textoRuta(preview)}</span>
      </div>

      {preview.advertencias.map((a) => (
        <div key={a} className="flex items-start gap-2 rounded-md bg-warn-soft text-warn px-3 py-2 text-xs">
          <span className="mt-0.5 shrink-0"><Icon name="alertTriangle" size={12} /></span>
          <span>{a}</span>
        </div>
      ))}

      {preview.excedenteEstimado && (
        <fieldset className="space-y-1.5 text-sm">
          <legend className="text-xs text-tx-3 mb-1">
            Excedente pagado: <span className="font-mono text-tx">{formatCurrency(preview.excedenteEstimado)}</span>
          </legend>
          {(['DEVOLUCION', 'SALDO_A_FAVOR'] as const).map((v) => (
            <label key={v} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="destinoExcedente"
                value={v}
                checked={destino === v}
                onChange={() => onDestinoChange(v)}
              />
              <span className="text-tx">{LABEL_DESTINO[v]}</span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}
