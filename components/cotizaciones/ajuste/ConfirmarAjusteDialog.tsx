'use client';

import { useEffect } from 'react';
import { Icon } from '@/components/ui/Icon';
import { LABEL_DESTINO, textoRuta } from '@/components/cotizaciones/ajuste/AjustePreviewPanel';
import { formatCurrency } from '@/lib/utils';
import type { DestinoExcedente, PreviewAjuste } from '@/types/api';

type Props = {
  preview: PreviewAjuste;
  motivo: string;
  destino: DestinoExcedente | null;
  aplicando: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmarAjusteDialog({ preview, motivo, destino, aplicando, onCancel, onConfirm }: Props) {
  // Mientras se aplica no se permite cerrar: el ajuste puede estar anulando el DTE y el operador debe ver el resultado.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !aplicando) onCancel();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [aplicando, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !aplicando) onCancel();
      }}
    >
      <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-lg border border-bd bg-surface shadow-xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-bd">
          <h3 className="text-sm font-semibold text-tx">Confirmar ajuste de renta</h3>
          <button type="button" onClick={onCancel} disabled={aplicando} className="text-tx-3 hover:text-tx disabled:opacity-50" title="Cerrar">
            <Icon name="x" size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3 text-sm">
          <dl className="space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-tx-3">Total anterior</dt>
              <dd className="font-mono text-tx-2">{formatCurrency(preview.totalAnterior)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-tx-3">Total nuevo</dt>
              <dd className="font-mono font-semibold text-tx">{formatCurrency(preview.totalNuevo)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-tx-3">Diferencia</dt>
              <dd className="font-mono text-ok">−{formatCurrency(preview.diferencia)}</dd>
            </div>
            {preview.excedenteEstimado && destino && (
              <div className="flex justify-between">
                <dt className="text-tx-3">Excedente ({LABEL_DESTINO[destino]})</dt>
                <dd className="font-mono text-tx">{formatCurrency(preview.excedenteEstimado)}</dd>
              </div>
            )}
          </dl>

          <p className="rounded-md border border-bd bg-bg-sunken px-3 py-2 text-tx">{textoRuta(preview)}</p>

          <div>
            <p className="text-xs text-tx-3 mb-1">Motivo</p>
            <p className="text-tx whitespace-pre-wrap">{motivo}</p>
          </div>

          <p className="text-xs text-tx-3">Esta acción no se puede deshacer.</p>
        </div>

        <div className="flex justify-end gap-2 px-4 py-3 border-t border-bd">
          <button
            type="button"
            onClick={onCancel}
            disabled={aplicando}
            className="px-3 py-1.5 rounded-md text-sm font-medium border border-bd text-tx-2 hover:bg-bg-sunken disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={aplicando}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50"
          >
            <Icon name="check" size={14} /> {aplicando ? 'Aplicando…' : 'Aplicar ajuste'}
          </button>
        </div>
      </div>
    </div>
  );
}
