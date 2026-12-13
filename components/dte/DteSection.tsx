'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { ConfirmRow } from '@/components/ui/ConfirmRow';
import { EstadoDteBadge } from '@/components/facturas/EstadoDteBadge';
import { TipoDteBadge } from '@/components/facturas/TipoDteBadge';
import { DteDescargasMenu } from '@/components/dte/DteDescargasMenu';
import type { DescargaDteItem } from '@/components/dte/DteDescargasMenu';
import { formatDate, formatDateTime } from '@/lib/utils';
import { nombreDteConSigla } from '@/lib/dte';
import type { Cliente, Factura, TipoDTE, TipoDTEEmitible } from '@/types/api';

type DocBase = Pick<
  Factura,
  'id' | 'tipoDTE' | 'estadoDTE' | 'dteId' | 'dteControlNumber' | 'dteRespuestaMH'
> & { fechaDTE?: string | null; correoDte?: Factura['correoDte'] };

type Props = {
  doc: DocBase;
  kind: 'factura' | 'nota';
  cliente?: Pick<Cliente, 'id' | 'ncr' | 'tipoDocumento' | 'numeroDocumento' | 'actividadEconomica' | 'email' | 'departamento' | 'municipio' | 'complemento'>;
  isAdmin?: boolean;
  isOperador?: boolean;
  emitirError?: string | null;
  isEmitiendo?: boolean;
  isSincronizando?: boolean;
  isDescargandoPdf?: boolean;
  onAsignarTipo?: (tipo: TipoDTEEmitible) => void;
  // Corrige un tipo mal elegido al generar la factura; solo mientras el DTE no se haya aceptado en el MH.
  onCambiarTipo?: (tipo: TipoDTEEmitible) => void;
  isCambiandoTipo?: boolean;
  onEmitir?: () => void;
  onSincronizar?: () => void;
  onReemitir?: () => void;
  onAnular?: () => void;
  onAnularSoloDTE?: (motivo: string) => void;
  isAnulandoSoloDTE?: boolean;
  anularError?: string | null;
  onDescargarJson?: () => void;
  isDescargandoJson?: boolean;
  onDescargarPdf?: () => void;
  // Si se provee, se renderiza un input de correo + boton "Enviar por correo"
  // bajo la fila de botones cuando el DTE esta APROBADO. La funcion recibe el
  // correo destino; el sub-componente padre maneja la llamada y feedback.
  onEnviarEmail?: (email: string) => Promise<void> | void;
  isEnviandoEmail?: boolean;
  // FSE historicos (tipoDTE SUJETO_EXCLUIDO) ya no se emiten/reemiten desde
  // ventas — el flujo se movio al modulo de Compras (Task 7). Oculta los
  // botones de emision/reemision y muestra una nota explicativa en su lugar.
  emisionBloqueada?: boolean;
  // La factura necesita período de renta registrado para emitir (viaja en las
  // observaciones del DTE). Con true se deshabilitan asignar tipo / emitir /
  // reemitir y se muestra el hint que dirige al card de período. Solo aplica
  // a kind 'factura'.
  faltaPeriodo?: boolean;
  // FEX (fase 2): sin recinto fiscal / régimen no se puede emitir — se
  // completan en el card «Datos de exportación». Análogo a faltaPeriodo.
  faltanDatosExportacion?: boolean;
};

const TIPO_INFO: Record<TipoDTE, { label: string; desc: string }> = {
  FC:              { label: 'FC — Factura Consumidor',          desc: 'Para consumidores finales sin NIT.' },
  CCF:             { label: 'CCF — Comprobante Crédito Fiscal', desc: 'Para contribuyentes con NIT y NCR.' },
  SUJETO_EXCLUIDO: { label: 'FSE — Sujeto Excluido',            desc: 'Para sujetos no contribuyentes del IVA.' },
  FEX:             { label: 'FEX', desc: 'Factura de Exportación' },
};

// Cada tipo de DTE exige campos distintos del cliente; el backend rechaza
// la emision si faltan. Devolvemos el motivo legible para el tooltip cuando
// la opcion queda deshabilitada.
function motivoBloqueo(tipo: TipoDTEEmitible, c: Props['cliente']): string | null {
  if (!c) return 'Falta información del cliente';
  if (tipo === 'CCF') {
    if (!c.ncr) return 'Requiere NCR en el cliente';
    if (!c.actividadEconomica) return 'Requiere actividad económica en el cliente';
    if (!c.email) return 'Requiere correo electrónico en el cliente';
    if ((c.tipoDocumento !== 'DUI' && c.tipoDocumento !== 'NIT') || !c.numeroDocumento) return 'Requiere DUI o NIT en el cliente';
    return null;
  }
  return null;
}

export function DteSection(props: Props) {
  const { doc, kind, cliente, isAdmin, isOperador, emitirError, isEmitiendo, isSincronizando, isDescargandoPdf } = props;
  const [confirmEmit, setConfirmEmit] = useState(false);
  const [confirmTipo, setConfirmTipo] = useState<TipoDTEEmitible | null>(null);
  const [cambiarTipoAbierto, setCambiarTipoAbierto] = useState(false);
  const [tipoNuevo, setTipoNuevo] = useState<TipoDTEEmitible | null>(null);

  // Confirmación inline de "anular DTE y cambiar tipo": pide un motivo (mín. 10)
  // que se manda al MH. Valor por defecto editable.
  const MOTIVO_ANULAR_DEFAULT = 'Cambio de tipo de documento tributario a solicitud del cliente';
  const [confirmAnularTipo, setConfirmAnularTipo] = useState(false);
  const [motivoAnular, setMotivoAnular] = useState(MOTIVO_ANULAR_DEFAULT);
  const motivoAnularValido = motivoAnular.trim().length >= 10;

  // Items del botón unificado de descargas (estado APROBADO). El item de JSON
  // solo existe si el consumidor pasó onDescargarJson (notas de crédito no).
  const itemsDescarga: DescargaDteItem[] = [
    {
      label: 'PDF oficial',
      loadingLabel: 'Generando…',
      icon: 'fileText',
      isLoading: isDescargandoPdf,
      onClick: () => props.onDescargarPdf?.(),
    },
  ];
  if (props.onDescargarJson) {
    itemsDescarga.push({
      label: 'JSON',
      loadingLabel: 'Obteniendo…',
      icon: 'clipboard',
      isLoading: props.isDescargandoJson,
      onClick: () => props.onDescargarJson?.(),
    });
  }

  const anularErrorBlock = props.anularError ? (
    <div className="mt-2 flex items-start gap-2 bg-danger-soft text-danger rounded-md px-3 py-2 text-sm">
      <Icon name="alertTriangle" size={14} />
      <span>{props.anularError}</span>
    </div>
  ) : null;

  const hintPeriodo = props.faltaPeriodo ? (
    <p className="mt-3 text-xs text-warn">
      Registrá el período de renta antes de emitir el DTE — usá el card «Período de renta» de esta página.
    </p>
  ) : null;

  // FEX (fase 2): ya se emite desde ventas, pero exige recinto/régimen — el
  // hint dirige al card «Datos de exportación» en vez de bloquear la emisión.
  const hintDatosExportacion = props.faltanDatosExportacion ? (
    <p className="mt-3 text-xs text-warn">
      Completá los datos de exportación antes de emitir — usá el card «Datos de exportación» de esta página.
    </p>
  ) : null;

  // emisionBloqueada solo aplica a SUJETO_EXCLUIDO histórico (FSE, movido al
  // módulo de Compras) — FEX (fase 2) ya emite y usa faltanDatosExportacion.
  const bloqueoBlock = props.emisionBloqueada ? (
    <p className="mt-3 text-xs text-tx-3">Los FSE ahora se gestionan desde el módulo de Compras.</p>
  ) : null;

  const confirmAnularTipoBlock = confirmAnularTipo ? (
    <div className="mt-3 rounded-md border border-bd bg-bg-sunken p-3 space-y-2">
      <div className="text-sm font-medium text-tx">Anular el DTE para cambiar de tipo</div>
      <p className="text-xs text-tx-3">
        El DTE se anulará ante el Ministerio de Hacienda y la factura volverá a quedar sin tipo, lista para
        emitir de nuevo. El MH solo permite anular DTEs de hasta 3 días.
      </p>
      <textarea
        rows={3}
        value={motivoAnular}
        onChange={(e) => setMotivoAnular(e.target.value)}
        placeholder="Motivo de la anulación (mín. 10 caracteres)…"
        className="w-full px-2 py-1.5 rounded border border-bd bg-bg text-sm"
      />
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          className="inline-flex items-center px-3 py-1.5 rounded-md text-sm border border-bd text-tx-2 hover:bg-bg-sunken"
          onClick={() => {
            setConfirmAnularTipo(false);
            setMotivoAnular(MOTIVO_ANULAR_DEFAULT);
          }}
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={!motivoAnularValido || props.isAnulandoSoloDTE}
          onClick={() => { props.onAnularSoloDTE?.(motivoAnular.trim()); }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50"
        >
          <Icon name="refresh" size={14} /> {props.isAnulandoSoloDTE ? 'Anulando…' : 'Anular y cambiar tipo'}
        </button>
      </div>
    </div>
  ) : null;

  const tipoActual: TipoDTE | 'NC' | null = kind === 'nota' ? 'NC' : doc.tipoDTE;

  // FEX no tiene alternativa: un cliente internacional solo admite Factura de Exportación.
  const tiposAlternativos: TipoDTEEmitible[] =
    kind === 'factura' && (tipoActual === 'FC' || tipoActual === 'CCF')
      ? (['FC', 'CCF'] as const).filter((t) => t !== tipoActual)
      : [];
  const puedeCambiarTipo =
    !!props.onCambiarTipo && !!isOperador && !props.emisionBloqueada && tiposAlternativos.length > 0;

  function cerrarCambiarTipo() {
    setCambiarTipoAbierto(false);
    setTipoNuevo(null);
  }

  const botonCambiarTipo = puedeCambiarTipo && !cambiarTipoAbierto ? (
    <button
      type="button"
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium border border-bd text-tx-2 hover:bg-bg-sunken disabled:opacity-50 disabled:cursor-not-allowed"
      onClick={() => {
        setConfirmEmit(false);
        setCambiarTipoAbierto(true);
      }}
      disabled={isEmitiendo || props.isCambiandoTipo}
    >
      <Icon name="refresh" size={14} /> {props.isCambiandoTipo ? 'Cambiando…' : 'Cambiar tipo de DTE'}
    </button>
  ) : null;

  const cambiarTipoBlock = puedeCambiarTipo && cambiarTipoAbierto && tipoActual && tipoActual !== 'NC' ? (
    <div className="mt-3 rounded-md border border-bd bg-bg-sunken p-3 space-y-3">
      <div>
        <div className="text-sm font-medium text-tx">Cambiar tipo de DTE</div>
        <p className="text-xs text-tx-3 mt-0.5">
          Tipo actual: {nombreDteConSigla(tipoActual)}. El documento aún no ha sido aceptado por el Ministerio de
          Hacienda, así que se puede corregir sin anularlo.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {tiposAlternativos.map((t) => {
          const bloqueo = motivoBloqueo(t, cliente);
          return (
            <button
              key={t}
              type="button"
              disabled={!!bloqueo}
              onClick={() => setTipoNuevo(t)}
              title={bloqueo ?? undefined}
              className={`text-left rounded-md border p-3 bg-bg transition-colors ${
                bloqueo
                  ? 'border-bd opacity-60 cursor-not-allowed'
                  : tipoNuevo === t
                    ? 'border-accent cursor-pointer'
                    : 'border-bd hover:bg-bg-sunken cursor-pointer'
              }`}
            >
              <div className="text-sm font-medium text-tx mb-1">{TIPO_INFO[t].label}</div>
              <div className="text-xs text-tx-3">{TIPO_INFO[t].desc}</div>
              {bloqueo && cliente && (
                <div className="mt-2 text-xs text-danger">
                  {bloqueo}.{' '}
                  <Link href={`/clientes/${cliente.id}`} className="underline">
                    Editar cliente
                  </Link>
                </div>
              )}
            </button>
          );
        })}
      </div>
      {tipoNuevo ? (
        <ConfirmRow
          message={
            <>
              ¿Cambiar el tipo de DTE de <strong>{nombreDteConSigla(tipoActual)}</strong> a{' '}
              <strong>{nombreDteConSigla(tipoNuevo)}</strong>?
            </>
          }
          confirmLabel="Cambiar tipo"
          variant="primary"
          onCancel={cerrarCambiarTipo}
          onConfirm={() => {
            props.onCambiarTipo?.(tipoNuevo);
            cerrarCambiarTipo();
          }}
        />
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            className="inline-flex items-center px-3 py-1.5 rounded-md text-sm border border-bd text-tx-2 hover:bg-bg"
            onClick={cerrarCambiarTipo}
          >
            Cancelar
          </button>
        </div>
      )}
    </div>
  ) : null;

  // ============ A) Sin tipo asignado (solo factura) ============
  if (kind === 'factura' && !doc.tipoDTE) {
    return (
      <div className="bg-bg border border-bd border-l-2 border-l-tx-3 rounded-md p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Icon name="fileText" size={18} />
          <h3 className="text-sm font-medium text-tx">Documento Tributario Electrónico</h3>
        </div>
        <p className="text-sm text-tx-2 mb-4">
          Esta factura no tiene tipo de documento tributario asignado. Seleccioná uno antes de emitir al Ministerio de Hacienda.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['FC', 'CCF'] as const).map((t) => {
            const bloqueo = motivoBloqueo(t, cliente);
            const deshabilitado = !!bloqueo;
            // El bloqueo por falta de período de renta también debe verse deshabilitado,
            // aunque el motivo textual (bloqueo) solo aplique a datos fiscales del cliente.
            const bloqueadoVisual = deshabilitado || props.faltaPeriodo;
            return (
              <button
                key={t}
                type="button"
                disabled={deshabilitado || !isOperador || props.faltaPeriodo}
                onClick={() => setConfirmTipo(t)}
                title={bloqueo ?? undefined}
                className={`text-left rounded-md border p-3 transition-colors ${
                  bloqueadoVisual
                    ? 'border-bd bg-bg-sunken opacity-60 cursor-not-allowed'
                    : 'border-bd hover:bg-bg-sunken cursor-pointer'
                }`}
              >
                <div className="text-sm font-medium text-tx mb-1">{TIPO_INFO[t].label}</div>
                <div className="text-xs text-tx-3">{TIPO_INFO[t].desc}</div>
                {bloqueo && cliente && (
                  <div className="mt-2 text-xs text-danger">
                    {bloqueo}.{' '}
                    <Link href={`/clientes/${cliente.id}`} className="underline">
                      Editar cliente
                    </Link>
                  </div>
                )}
              </button>
            );
          })}
        </div>
        {hintPeriodo}
        {confirmTipo && (
          <div className="mt-3">
            <ConfirmRow
              message={`¿Asignar ${TIPO_INFO[confirmTipo].label} como tipo de DTE? Podrás emitirla al MH después de asignarlo.`}
              confirmLabel="Asignar tipo"
              variant="primary"
              onCancel={() => setConfirmTipo(null)}
              onConfirm={() => {
                props.onAsignarTipo?.(confirmTipo);
                setConfirmTipo(null);
              }}
            />
          </div>
        )}
      </div>
    );
  }

  // ============ B+) Con tipo asignado o nota — header + estado ============
  return (
    <div className="bg-bg border border-bd rounded-md p-4 mb-4">
      <div className="flex items-center gap-2 mb-4">
        <Icon name="fileText" size={18} />
        <h3 className="text-sm font-medium text-tx">Documento Tributario Electrónico</h3>
      </div>

      <div className="flex flex-wrap gap-6 items-end pb-4 mb-4 border-b border-bd">
        <div>
          <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium mb-1">Tipo</div>
          {tipoActual === 'NC' ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-accent-soft text-accent">NC</span>
          ) : (
            tipoActual && <TipoDteBadge tipo={tipoActual} />
          )}
        </div>
        <div>
          <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium mb-1">Estado</div>
          <EstadoDteBadge estado={doc.estadoDTE} />
        </div>
        <div className="flex-1 min-w-52">
          <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium mb-1">Número de control</div>
          {doc.dteControlNumber ? (
            <div className="inline-block font-mono text-xs bg-bg-sunken px-2 py-1 rounded">{doc.dteControlNumber}</div>
          ) : (
            <span className="text-tx-3 text-sm">—</span>
          )}
        </div>
        {doc.fechaDTE && (
          <div>
            <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium mb-1">Emisión DTE</div>
            <div className="font-mono text-sm">{formatDate(doc.fechaDTE)}</div>
          </div>
        )}
      </div>

      {/* C) PENDIENTE */}
      {doc.estadoDTE === 'PENDIENTE' && (
        <>
          <div className="flex items-center gap-2 bg-warn-soft text-warn rounded-md px-3 py-2 text-sm">
            <Icon name="alertTriangle" size={14} />
            <span>Este documento aún no ha sido enviado al Ministerio de Hacienda.</span>
          </div>
          {hintPeriodo}
          {hintDatosExportacion}
          {emitirError && (
            <div className="mt-2 flex items-start gap-2 bg-danger-soft text-danger rounded-md px-3 py-2 text-sm">
              <Icon name="alertTriangle" size={14} />
              <span>{emitirError}</span>
            </div>
          )}
          {bloqueoBlock}
          {isOperador && !props.emisionBloqueada && !confirmEmit && !cambiarTipoAbierto && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setConfirmEmit(true)}
                disabled={isEmitiendo || props.isCambiandoTipo || props.faltaPeriodo || props.faltanDatosExportacion}
              >
                <Icon name="send" size={14} /> Emitir DTE
              </button>
              {botonCambiarTipo}
            </div>
          )}
          {cambiarTipoBlock}
          {isOperador && !props.emisionBloqueada && confirmEmit && (
            <div className="mt-3">
              <ConfirmRow
                message={`Se enviará ${tipoActual && tipoActual !== 'NC' ? `la ${nombreDteConSigla(tipoActual)}` : 'el documento'} al MH. Esta acción no se puede deshacer fácilmente. ¿Confirmar?`}
                confirmLabel="Confirmar emisión"
                variant="primary"
                onCancel={() => setConfirmEmit(false)}
                onConfirm={() => {
                  setConfirmEmit(false);
                  props.onEmitir?.();
                }}
              />
            </div>
          )}
        </>
      )}

      {/* D) PROCESANDO */}
      {doc.estadoDTE === 'PROCESANDO' && (
        <>
          <div className="flex items-center gap-2 bg-info-soft text-info rounded-md px-3 py-2 text-sm">
            <Icon name="refresh" size={14} />
            <span>El documento está siendo procesado por el Ministerio de Hacienda.</span>
          </div>
          {kind === 'factura' && (
            <p className="mt-2 text-xs text-tx-3">
              Cuando Hacienda lo apruebe, el sistema enviará automáticamente el DTE (PDF y JSON) al correo del cliente.
            </p>
          )}
          <div className="flex items-center gap-3 mt-3">
            {isAdmin && (
              <button
                type="button"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium border border-bd text-tx-2 hover:bg-bg-sunken"
                onClick={() => props.onSincronizar?.()}
                disabled={isSincronizando}
              >
                <Icon name="refresh" size={14} /> {isSincronizando ? 'Sincronizando…' : 'Sincronizar estado'}
              </button>
            )}
            <span className="text-tx-3 text-sm">Esto puede tardar entre 1 y 10 minutos.</span>
          </div>
        </>
      )}

      {/* E) APROBADO */}
      {doc.estadoDTE === 'APROBADO' && (
        <>
          <div className="flex items-center gap-2 bg-ok-soft text-ok rounded-md px-3 py-2 text-sm">
            <Icon name="check" size={14} />
            <span>Documento aprobado por el Ministerio de Hacienda.</span>
          </div>
          {kind === 'factura' && <CorreoDteBanner correo={doc.correoDte} />}
          {doc.dteControlNumber && (
            <div className="my-3 p-3 bg-bg-sunken rounded-md">
              <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium mb-1">N° de control DTE</div>
              <div className="font-mono text-base font-semibold">{doc.dteControlNumber}</div>
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <DteDescargasMenu items={itemsDescarga} />
            {isAdmin && props.onAnularSoloDTE && (
              <button
                type="button"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium border border-bd text-tx-2 hover:bg-bg-sunken"
                onClick={() => setConfirmAnularTipo(true)}
              >
                <Icon name="refresh" size={14} /> Anular DTE y cambiar tipo
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium border border-danger text-danger hover:bg-danger-soft"
                onClick={() => props.onAnular?.()}
              >
                <Icon name="trash" size={14} /> {kind === 'nota' ? 'Anular nota' : 'Anular factura'}
              </button>
            )}
          </div>
          {anularErrorBlock}
          {confirmAnularTipoBlock}
          {props.onEnviarEmail && <EnviarPorCorreoForm onEnviar={props.onEnviarEmail} isEnviando={!!props.isEnviandoEmail} />}
        </>
      )}

      {/* F) RECHAZADO */}
      {doc.estadoDTE === 'RECHAZADO' && (
        <>
          <div className="flex items-start gap-2 bg-danger-soft text-danger rounded-md px-3 py-2 text-sm">
            <Icon name="alertTriangle" size={14} />
            <span>El Ministerio de Hacienda rechazó este documento.</span>
          </div>
          {doc.dteRespuestaMH && (() => {
            // El payload real del MH vive en dteRespuestaMH.mhResponse.data —
            // antes leíamos campos planos (.codigo, .descripcionMsg, .observaciones)
            // que no existen en ese nivel y la sección salía con "—" / vacía.
            const mh = doc.dteRespuestaMH.mhResponse?.data;
            const codigo = mh?.codigoMsg;
            const descripcion = mh?.descripcionMsg;
            const observaciones = mh?.observaciones ?? [];
            return (
              <div className="mt-3">
                <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium mb-2">Motivo del rechazo</div>
                <pre className="p-3 bg-danger-soft border border-danger rounded-md text-xs font-mono whitespace-pre-wrap text-tx">
{`Código: ${codigo ?? '—'}
Descripción: ${descripcion ?? '—'}${observaciones.length > 0 ? '\n\nObservaciones:\n' + observaciones.map((o: string) => '- ' + o).join('\n') : ''}`}
                </pre>
              </div>
            );
          })()}
          {bloqueoBlock}
          {hintPeriodo}
          {hintDatosExportacion}
          {isOperador && !props.emisionBloqueada && !cambiarTipoAbierto && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => props.onReemitir?.()}
                disabled={isEmitiendo || props.isCambiandoTipo || props.faltaPeriodo || props.faltanDatosExportacion}
              >
                <Icon name="refresh" size={14} /> {kind === 'nota' ? 'Corregir y re-emitir nota' : 'Corregir y re-emitir'}
              </button>
              {botonCambiarTipo}
            </div>
          )}
          {cambiarTipoBlock}
        </>
      )}

      {/* G) ANULADO */}
      {doc.estadoDTE === 'ANULADO' && (
        <div className="flex items-center gap-2 bg-bg-sunken text-tx-2 rounded-md px-3 py-2 text-sm">
          <Icon name="x" size={14} />
          <span>Este DTE fue anulado.</span>
        </div>
      )}
    </div>
  );
}

// Sub-componente para el envio del DTE por correo. Estado local para el email
// y validacion mientras tipea — el padre solo recibe el correo y maneja la
// llamada.
function EnviarPorCorreoForm({
  onEnviar,
  isEnviando,
}: {
  onEnviar: (email: string) => Promise<void> | void;
  isEnviando: boolean;
}) {
  const [email, setEmail] = useState('');
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!emailValido || isEnviando) return;
    await onEnviar(email);
    setEmail('');
  }

  return (
    <form onSubmit={submit} className="mt-4 pt-4 border-t border-bd flex flex-wrap items-center gap-2">
      <div className="text-2xs uppercase tracking-wider text-tx-3 font-medium w-full mb-1">
        Enviar DTE por correo
      </div>
      <input
        type="email"
        required
        placeholder="cliente@empresa.sv"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="flex-1 min-w-[200px] px-3 py-1.5 text-sm rounded-md border border-bd bg-surface text-tx placeholder:text-tx-3 focus:outline-none focus:border-accent"
      />
      <button
        type="submit"
        disabled={!emailValido || isEnviando}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-navy hover:bg-accent-dim disabled:opacity-50"
      >
        <Icon name="send" size={14} />
        {isEnviando ? 'Enviando…' : 'Enviar'}
      </button>
    </form>
  );
}

// El envío del DTE al cliente es automático al aprobarse; el banner deja claro si ya salió y a qué correo,
// para que el operador no lo reenvíe a mano sin necesidad (o sepa que debe hacerlo si falló).
function CorreoDteBanner({ correo }: { correo: Factura['correoDte'] }) {
  if (!correo) return null;
  if (correo.estado === 'ENVIADO') {
    return (
      <div className="mt-2 flex items-start gap-2 bg-info-soft text-info rounded-md px-3 py-2 text-sm">
        <Icon name="send" size={14} />
        <span>
          {correo.tipo === 'DTE_ENVIADO_MANUAL' ? 'El DTE (PDF y JSON) se envió manualmente a' : 'El sistema ya envió el DTE (PDF y JSON) al correo del cliente'}{' '}
          <strong className="font-semibold break-all">{correo.destinatario}</strong> el {formatDateTime(correo.createdAt)}.
        </span>
      </div>
    );
  }
  return (
    <div className="mt-2 flex items-start gap-2 bg-warn-soft text-warn rounded-md px-3 py-2 text-sm">
      <Icon name="alertTriangle" size={14} />
      <span>
        No se pudo enviar el DTE al cliente
        {correo.destinatario ? <> (<strong className="font-semibold break-all">{correo.destinatario}</strong>)</> : null}
        {correo.error ? `: ${correo.error}` : ''}. Puedes enviarlo manualmente con el campo de correo de abajo.
      </span>
    </div>
  );
}
