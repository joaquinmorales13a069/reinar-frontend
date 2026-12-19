'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { ConfirmRow } from '@/components/ui/ConfirmRow';
import { GenerarFacturaModal } from '@/components/cotizaciones/GenerarFacturaModal';
import { ROLES_AJUSTE } from '@/components/cotizaciones/ajuste/AjusteRentaForm';
import {
  descargarCotizacionPdf,
  useCambiarEstadoCotizacion,
  useCrearVariante,
  useEliminarCotizacion,
} from '@/hooks/use-cotizaciones';
import { formatDate, hoySV, isoToFechaSV, letraOpcion } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import type { Cotizacion } from '@/types/api';
import {
  EnvioCorreoCotizacion,
  envioCorreoInicial,
  envioCorreoIncompleto,
  correosParaEnviar,
} from '@/components/cotizaciones/EnvioCorreoCotizacion';

type Confirm = null | 'eliminar' | 'enviar' | 'aprobar' | 'rechazar';

export function AccionesEstado({ cotizacion }: { cotizacion: Cotizacion }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [showGenerar, setShowGenerar] = useState(false);
  const [conflicto, setConflicto] = useState<string | null>(null);
  const [envio, setEnvio] = useState(() => envioCorreoInicial(cotizacion));
  const cambiar = useCambiarEstadoCotizacion();
  const eliminar = useEliminarCotizacion();
  const crearVariante = useCrearVariante();
  const user = useAuthStore((s) => s.user);
  const puedeEscribir = !!user && user.rol !== 'VISUALIZADOR';
  const puedeAjustar = !!user && ROLES_AJUSTE.includes(user.rol);
  // El backend revalida; esto solo evita el round-trip con un hint claro.
  const varianteAprobada = (cotizacion.variantes ?? []).some((v) => v.estado === 'APROBADA');
  // Mismo criterio que el backend: vigente durante todo el día de vencimiento (hora SV).
  const vencida =
    cotizacion.estado === 'ENVIADA' &&
    !!cotizacion.fechaVencimiento &&
    isoToFechaSV(cotizacion.fechaVencimiento) < hoySV();
  const puedeAprobarVencida = !!user && (user.rol === 'ADMIN' || user.rol === 'GERENTE');

  async function nuevaVariante() {
    try {
      const v = await crearVariante.mutateAsync(cotizacion.id);
      router.push(`/cotizaciones/${v.id}`);
    } catch {
      // el hook ya muestra el toast de error
    }
  }

  const btnBase =
    'inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors';

  async function aplicar(estado: 'ENVIADA' | 'APROBADA' | 'RECHAZADA') {
    setConflicto(null);
    try {
      await cambiar.mutateAsync({
        id: cotizacion.id,
        estado,
        confirmarVencida: estado === 'APROBADA' && vencida && puedeAprobarVencida,
        correos: estado === 'ENVIADA' ? correosParaEnviar(envio) : undefined,
      });
      setConfirm(null);
    } catch (err) {
      // El toast lo maneja el hook. Para conflictos de disponibilidad al aprobar
      // mostramos además un detalle inline accionable (qué ítems faltan).
      const e = err as { response?: { data?: { error?: { code?: string; message?: string } } } };
      if (e?.response?.data?.error?.code === 'CONFLICTO_DISPONIBILIDAD') {
        setConflicto(e.response.data.error.message ?? 'Inventario no disponible para aprobar.');
      }
      // Dejamos el ConfirmRow abierto para reintentar.
    }
  }

  async function quitar() {
    await eliminar.mutateAsync(cotizacion.id);
    router.push('/cotizaciones');
  }

  // Botones contextuales según estado: el backend bloquea cualquier transición
  // no listada en TRANSICIONES_VALIDAS, así que la UI solo expone las posibles.
  let botones: React.ReactNode = null;
  if (cotizacion.estado === 'BORRADOR') {
    botones = (
      <>
        {!cotizacion.esVentaPerdida && <button
          type="button"
          disabled={crearVariante.isPending || varianteAprobada}
          title={varianteAprobada ? 'Ya existe una variante aprobada de este número' : undefined}
          className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken disabled:opacity-50`}
          onClick={() => { void nuevaVariante(); }}
        >
          <Icon name="copy" size={14} /> {crearVariante.isPending ? 'Creando…' : 'Crear variante'}
        </button>}
        <Link href={`/cotizaciones/${cotizacion.id}/editar`} className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken`}>
          <Icon name="edit" size={14} /> Editar
        </Link>
        <button type="button" className={`${btnBase} border border-bd text-danger hover:bg-danger-soft`} onClick={() => setConfirm('eliminar')}>
          <Icon name="trash" size={14} /> Eliminar
        </button>
        <button type="button" className={`${btnBase} bg-accent text-navy hover:bg-accent-dim`} onClick={() => {
          // Cada apertura parte del prefill: una lista editada y cancelada no debe arrastrarse.
          setEnvio(envioCorreoInicial(cotizacion));
          setConfirm('enviar');
        }}>
          <Icon name="send" size={14} /> Marcar como enviada
        </button>
      </>
    );
  } else if (cotizacion.estado === 'ENVIADA') {
    botones = (
      <>
        {!cotizacion.esVentaPerdida && <button
          type="button"
          disabled={crearVariante.isPending || varianteAprobada}
          title={varianteAprobada ? 'Ya existe una variante aprobada de este número' : undefined}
          className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken disabled:opacity-50`}
          onClick={() => { void nuevaVariante(); }}
        >
          <Icon name="copy" size={14} /> {crearVariante.isPending ? 'Creando…' : 'Crear variante'}
        </button>}
        <button type="button" className={`${btnBase} border border-bd text-danger hover:bg-danger-soft`} onClick={() => setConfirm('rechazar')}>
          <Icon name="x" size={14} /> Rechazar
        </button>
        {vencida && (
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-warn-soft text-warn"
            title={`Venció el ${formatDate(cotizacion.fechaVencimiento)}`}
          >
            <Icon name="alertTriangle" size={13} /> Vencida
          </span>
        )}
        <button
          type="button"
          disabled={vencida && !puedeAprobarVencida}
          title={vencida && !puedeAprobarVencida ? 'Cotización vencida: solo un ADMIN o GERENTE puede aprobarla' : undefined}
          className={`${btnBase} bg-accent text-navy hover:bg-accent-dim disabled:opacity-50 disabled:cursor-not-allowed`}
          onClick={() => setConfirm('aprobar')}
        >
          <Icon name="check" size={14} /> Aprobar
        </button>
      </>
    );
  } else if (cotizacion.estado === 'APROBADA' && cotizacion.factura) {
    botones = (
      <Link href={`/facturas/${cotizacion.factura.id}`} className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken`}>
        <Icon name="receipt" size={14} /> Ver factura {cotizacion.factura.numeroFactura}
      </Link>
    );
  } else if (cotizacion.estado === 'APROBADA' && !cotizacion.factura) {
    // Cotizacion aprobada sin factura: el usuario decide cuando generarla
    // (puede haber rentas pendientes de despachar antes de facturar).
    botones = (
      <button
        type="button"
        className={`${btnBase} bg-accent text-navy hover:bg-accent-dim`}
        onClick={() => setShowGenerar(true)}
      >
        <Icon name="receipt" size={14} /> Generar factura
      </button>
    );
  } else if (cotizacion.estado === 'CANCELADA' && cotizacion.factura) {
    // Mantenemos el link a la factura (ahora ANULADA) para trazabilidad: el
    // usuario debe poder llegar al documento que disparo la cancelacion.
    botones = (
      <Link href={`/facturas/${cotizacion.factura.id}`} className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken`}>
        <Icon name="receipt" size={14} /> Ver factura anulada {cotizacion.factura.numeroFactura}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken`}
        onClick={() =>
          void descargarCotizacionPdf(
            cotizacion.id,
            cotizacion.numeroCotizacion,
            letraOpcion(cotizacion.numeroCotizacion, (cotizacion.variantes ?? []).length > 0),
          )
        }
      >
        <Icon name="download" size={14} /> PDF
      </button>
      {/* Cotización aprobada: el despacho puede arrancar aunque aún no exista
          factura (flujo cotización-first) — se ofrece junto al link/botón de
          factura, no en su lugar. */}
      {cotizacion.estado === 'APROBADA' && puedeEscribir && !cotizacion.esVentaPerdida && (
        <button
          type="button"
          className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken`}
          onClick={() => router.push(`/actas/nueva?cotizacionId=${cotizacion.id}`)}
        >
          <Icon name="package" size={14} /> Crear acta de entrega
        </button>
      )}
      {cotizacion.estado === 'APROBADA' && puedeAjustar && !cotizacion.esVentaPerdida && (
        <Link href={`/cotizaciones/${cotizacion.id}/ajustar`} className={`${btnBase} border border-bd text-tx-2 hover:bg-bg-sunken`}>
          <Icon name="edit" size={14} /> Ajustar renta
        </Link>
      )}
      {botones}

      {conflicto && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50 rounded-lg border border-danger-soft bg-danger-soft p-3 shadow-xl">
          <div className="flex items-start gap-2">
            <span className="text-danger mt-0.5 shrink-0"><Icon name="x" size={16} /></span>
            <div className="text-sm text-tx">
              <p className="font-medium">No se pudo aprobar</p>
              <p className="text-xs mt-0.5 text-tx-2">{conflicto}</p>
            </div>
            <button type="button" className="ml-auto text-tx-3 hover:text-tx" onClick={() => setConflicto(null)}>
              <Icon name="x" size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ConfirmRow flotante en la esquina inferior — fuera del flujo del header
          para no romper el layout del PageHeader.actions. */}
      {confirm && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-40 shadow-xl">
          {confirm === 'eliminar' && (
            <ConfirmRow
              message={`Eliminar el borrador ${cotizacion.numeroCotizacion}?`}
              confirmLabel="Eliminar"
              onCancel={() => setConfirm(null)}
              onConfirm={quitar}
            />
          )}
          {confirm === 'enviar' && (
            <ConfirmRow
              message={
                <div className="space-y-3">
                  <p>Marcar como enviada al cliente? No podrás editar más ítems.</p>
                  <EnvioCorreoCotizacion value={envio} onChange={setEnvio} idPrefix="detalle-envio" />
                </div>
              }
              confirmLabel="Marcar enviada"
              variant="primary"
              confirmDisabled={cambiar.isPending || envioCorreoIncompleto(envio)}
              onCancel={() => setConfirm(null)}
              onConfirm={() => aplicar('ENVIADA')}
            />
          )}
          {confirm === 'aprobar' && (
            <ConfirmRow
              message={
                vencida
                  ? `Esta cotización venció el ${formatDate(cotizacion.fechaVencimiento)}. ¿Aprobarla de todos modos con los precios cotizados? Quedará registrado en auditoría.`
                  : 'Aprobar la cotización? Se rentean los equipos disponibles.'
              }
              confirmLabel={vencida ? 'Aprobar vencida' : 'Aprobar'}
              variant="primary"
              onCancel={() => setConfirm(null)}
              onConfirm={() => aplicar('APROBADA')}
            />
          )}
          {confirm === 'rechazar' && (
            <ConfirmRow
              message="Rechazar la cotización? No se podrá reabrir."
              confirmLabel="Rechazar"
              onCancel={() => setConfirm(null)}
              onConfirm={() => aplicar('RECHAZADA')}
            />
          )}
        </div>
      )}

      {showGenerar && (
        <GenerarFacturaModal
          cotizacionId={cotizacion.id}
          cliente={{
            id: cotizacion.cliente.id,
            tipo: cotizacion.cliente.tipo,
            razonSocial: cotizacion.cliente.razonSocial,
            nombre: cotizacion.cliente.nombre,
            apellido: cotizacion.cliente.apellido,
            manejaQuedan: cotizacion.cliente.manejaQuedan,
            diasRecepcionQuedan: cotizacion.cliente.diasRecepcionQuedan,
          }}
          // No tenemos info de actas en el detalle de cotizacion (la relacion
          // vive a traves de la factura, que aun no existe). Pasamos true para
          // ocultar el banner — el flujo de despacho/devolucion se ve en el
          // modulo de actas.
          actasTodasDevueltas={true}
          onClose={() => setShowGenerar(false)}
        />
      )}
    </>
  );
}
