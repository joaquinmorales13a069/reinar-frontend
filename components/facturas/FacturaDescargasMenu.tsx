'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/Icon';
import {
  descargarFacturaPdfBranded,
  descargarFacturaPdfOficialDTE,
  descargarFacturaJsonDTE,
} from '@/hooks/use-facturas';
import type { FacturaListItem } from '@/types/api';

// Menú de descargas por fila. El "⋯" agrupa PDF de sistema (siempre) + DTE en
// PDF y JSON (solo con DTE aprobado). Vive dentro de una fila clickeable, por
// eso cada handler hace stopPropagation para no navegar al detalle.
const ANCHO_MENU = 224; // w-56
const MARGEN = 4;

export function FacturaDescargasMenu({ factura }: { factura: FacturaListItem }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // pos se limpia al cerrar para que al reabrir se vuelva a medir (la fila pudo moverse).
  function cerrarMenu() {
    setOpen(false);
    setPos(null);
  }

  // Portal + position:fixed: el contenedor de la tabla tiene overflow y recortaba el menú en la última fila.
  useLayoutEffect(() => {
    if (!open || !btnRef.current || !menuRef.current) return;
    const btn = btnRef.current.getBoundingClientRect();
    const alto = menuRef.current.offsetHeight;
    // Si no cabe debajo del botón se abre hacia arriba, para no salirse del viewport.
    const abajo = btn.bottom + MARGEN + alto <= window.innerHeight;
    setPos({
      top: abajo ? btn.bottom + MARGEN : Math.max(MARGEN, btn.top - MARGEN - alto),
      left: Math.max(MARGEN, btn.right - ANCHO_MENU),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !menuRef.current?.contains(t)) cerrarMenu();
    }
    // Con position:fixed el menú no sigue al botón al hacer scroll: se cierra en vez de quedar flotando desalineado.
    function cerrar() { cerrarMenu(); }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') cerrarMenu(); }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', cerrar, true);
    window.addEventListener('resize', cerrar);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', cerrar, true);
      window.removeEventListener('resize', cerrar);
    };
  }, [open]);

  const dteAprobado = factura.estadoDTE === 'APROBADO';
  const item = 'flex items-center gap-2 w-full px-3 py-2 text-sm text-tx-2 hover:bg-bg-sunken text-left';

  function run(fn: () => void) {
    cerrarMenu();
    fn();
  }

  return (
    <div className="relative inline-block">
      <button
        ref={btnRef}
        type="button"
        title="Descargas"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1 h-8 pl-2 pr-1.5 rounded-md border border-bd text-tx-2 hover:bg-bg-sunken hover:text-tx transition-colors ${open ? 'bg-bg-sunken text-tx' : ''}`}
        onClick={(e) => { e.stopPropagation(); if (open) cerrarMenu(); else setOpen(true); }}
      >
        <Icon name="download" size={14} />
        <Icon name="chevronDown" size={12} />
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          // Oculto hasta medir su alto y posicionarlo, para que no parpadee en (0,0).
          style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}
          className="fixed z-50 w-56 rounded-md border border-bd bg-bg shadow-lg py-1"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={(e) => { e.stopPropagation(); run(() => descargarFacturaPdfBranded(factura.id, factura.numeroFactura)); }}
          >
            <Icon name="download" size={14} /> Descargar PDF (sistema)
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!dteAprobado}
            title={dteAprobado ? undefined : 'Disponible cuando el DTE está aprobado'}
            className={`${item} disabled:opacity-40 disabled:cursor-not-allowed`}
            onClick={(e) => { e.stopPropagation(); run(() => descargarFacturaPdfOficialDTE(factura.id, factura.numeroFactura)); }}
          >
            <Icon name="fileText" size={14} /> Descargar DTE (PDF)
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!dteAprobado}
            title={dteAprobado ? undefined : 'Disponible cuando el DTE está aprobado'}
            className={`${item} disabled:opacity-40 disabled:cursor-not-allowed`}
            onClick={(e) => { e.stopPropagation(); run(() => descargarFacturaJsonDTE(factura.id, factura.numeroFactura)); }}
          >
            <Icon name="clipboard" size={14} /> Descargar DTE (JSON)
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}
