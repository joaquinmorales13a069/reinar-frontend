'use client';

import type { Dispatch, SetStateAction } from 'react';
import { EmailsInput } from '@/components/ui/EmailsInput';
import type { Cotizacion } from '@/types/api';

export type EnvioCorreo = { enviar: boolean; correos: string[]; pendiente: string };

// El backend rechaza duplicados que solo difieren en mayúsculas; normalizar aquí evita ese 400.
export function normalizarCorreos(lista: (string | null | undefined)[]): string[] {
  const limpios = lista
    .filter((c): c is string => !!c && !!c.trim())
    .map((c) => c.trim().toLowerCase());
  return Array.from(new Set(limpios));
}

export function correosIniciales(c: Cotizacion): string[] {
  return normalizarCorreos([c.cliente.email, c.contactoSolicitante?.email]);
}

export function envioCorreoInicial(c: Cotizacion): EnvioCorreo {
  return { enviar: false, correos: correosIniciales(c), pendiente: '' };
}

// Marcado sin destinatarios, o con un correo escrito sin confirmar, enviaría a una lista distinta de la que se ve.
export function envioCorreoIncompleto(v: EnvioCorreo): boolean {
  return v.enviar && (v.correos.length === 0 || v.pendiente.trim() !== '');
}

export function correosParaEnviar(v: EnvioCorreo): string[] | undefined {
  return v.enviar ? normalizarCorreos(v.correos) : undefined;
}

type Props = {
  value: EnvioCorreo;
  // Updater funcional: confirmar un correo dispara onChange y onDraftChange seguidos, y con un objeto el segundo pisaría al primero.
  onChange: Dispatch<SetStateAction<EnvioCorreo>>;
  idPrefix: string;
};

export function EnvioCorreoCotizacion({ value, onChange, idPrefix }: Props) {
  const inputId = `${idPrefix}-correos`;
  return (
    <div className="space-y-2">
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-bd accent-accent cursor-pointer"
          checked={value.enviar}
          onChange={(e) => { const enviar = e.target.checked; onChange((v) => ({ ...v, enviar })); }}
        />
        <span className="text-sm leading-tight">
          <span className="font-medium text-tx">Enviar cotización por correo</span>
          <span className="block text-xs text-tx-3 mt-0.5">
            Si no lo marcas, la cotización se marca como enviada sin mandar ningún correo.
          </span>
        </span>
      </label>

      {value.enviar && (
        <div>
          <label htmlFor={inputId} className="block text-xs font-medium text-tx-2 mb-1">Destinatarios</label>
          <EmailsInput
            id={inputId}
            value={value.correos}
            onChange={(correos) => onChange((v) => ({ ...v, correos }))}
            onDraftChange={(pendiente) => onChange((v) => ({ ...v, pendiente }))}
            placeholder="agrega un email…"
            error={
              value.pendiente.trim()
                ? 'Pulsa Enter para agregar el correo'
                : value.correos.length === 0 ? 'Agrega al menos un correo' : undefined
            }
          />
        </div>
      )}
    </div>
  );
}
