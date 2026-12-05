'use client';

import { useState } from 'react';
import { ConfirmRow } from '@/components/ui/ConfirmRow';
import { useFijarConsecutivoInicial } from '@/hooks/use-configuracion';
import type { EstadoConsecutivo, TipoConsecutivo } from '@/types/api';

const inputCls = 'w-full px-3 py-2 text-sm rounded-md border border-bd bg-surface text-tx placeholder:text-tx-3 focus:outline-none focus:border-accent transition-colors font-mono';

const pad = (n: number) => String(n).padStart(5, '0');

export function ConsecutivoInicialField({
  tipo,
  label,
  estado,
  prefijo,
  sufijoFecha,
  puedeEditar,
}: {
  tipo: TipoConsecutivo;
  label: string;
  estado: EstadoConsecutivo | undefined;
  prefijo: string;
  sufijoFecha: string;
  puedeEditar: boolean;
}) {
  const [valor, setValor] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const fijar = useFijarConsecutivoInicial();

  const numero = Number(valor);
  const valido = /^\d+$/.test(valor) && numero >= 1 && numero <= 99999;

  if (estado?.bloqueado) {
    return (
      <div>
        <p className="text-xs font-medium text-tx-2 mb-1">{label}</p>
        <p className="text-sm text-tx">
          {estado.inicial !== null
            ? <>Fijado en <span className="font-mono">{pad(estado.inicial)}</span></>
            : 'Ya existen documentos emitidos'}
        </p>
        <p className="text-xs text-tx-3 mt-1">No se puede modificar.</p>
      </div>
    );
  }

  if (!puedeEditar) {
    return (
      <div>
        <p className="text-xs font-medium text-tx-2 mb-1">{label}</p>
        <p className="text-sm text-tx-3">Sin configurar (inicia en 00001)</p>
      </div>
    );
  }

  return (
    <div>
      <label className="block text-xs font-medium text-tx-2 mb-1">{label}</label>
      <div className="flex gap-2">
        <input
          className={inputCls}
          inputMode="numeric"
          placeholder="Ej. 150"
          maxLength={5}
          value={valor}
          onChange={(e) => { setValor(e.target.value.replace(/\D/g, '')); setConfirmando(false); }}
          // Está dentro del <form> de configuración: Enter no debe disparar "Guardar cambios".
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
        />
        <button
          type="button"
          disabled={!valido || fijar.isPending}
          onClick={() => setConfirmando(true)}
          className="shrink-0 px-3 py-1.5 rounded-md text-sm border border-bd hover:bg-bg-sunken transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Fijar
        </button>
      </div>
      <p className="text-xs text-tx-3 mt-1">
        {valido
          ? <>El próximo será <span className="font-mono text-tx-2">{prefijo}{sufijoFecha}{pad(numero)}</span></>
          : 'Sin configurar (inicia en 00001)'}
      </p>
      {confirmando && valido && (
        <div className="mt-2">
          <ConfirmRow
            variant="primary"
            confirmLabel="Fijar consecutivo"
            confirmDisabled={fijar.isPending}
            message={<>Este mes {label.toLowerCase()} arrancará en <span className="font-mono">{pad(numero)}</span>. Esta configuración se hace una sola vez y no se podrá cambiar.</>}
            onCancel={() => setConfirmando(false)}
            onConfirm={() => fijar.mutate({ tipo, inicial: numero }, { onSuccess: () => { setConfirmando(false); setValor(''); } })}
          />
        </div>
      )}
    </div>
  );
}
