'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/ui/PageHeader';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { AjusteRentaForm, ROLES_AJUSTE } from '@/components/cotizaciones/ajuste/AjusteRentaForm';
import { useCotizacion } from '@/hooks/use-cotizaciones';
import { useFactura } from '@/hooks/use-facturas';
import { isoToFechaSV } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

export default function AjustarRentaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const rol = useAuthStore((s) => s.user?.rol);
  const { data: cot, isLoading, error } = useCotizacion(id);
  // El detalle de cotización trae solo id/número/estado de la factura; las fechas de renta vigentes viven en la factura.
  const { data: factura, isLoading: cargandoFactura } = useFactura(cot?.factura?.id);

  const volver = () => router.push(`/cotizaciones/${id}`);
  const header = (
    <PageHeader
      title="Ajustar renta"
      subtitle={cot ? <span className="font-mono">{cot.numeroCotizacion}</span> : undefined}
      back
      backLabel="Cotización"
      onBack={volver}
    />
  );

  // Mientras el store de auth hidrata, rol es undefined: no mostramos "sin permiso" prematuramente.
  if (!rol || isLoading || (cot?.factura && cargandoFactura)) {
    return <div className="flex justify-center py-12"><Spinner /></div>;
  }
  if (!ROLES_AJUSTE.includes(rol)) {
    return (
      <div>
        {header}
        <EmptyState icon="shield" title="Sin permiso" message="Tu rol no permite ajustar la renta de cotizaciones." />
      </div>
    );
  }
  if (error || !cot) {
    return (
      <div>
        {header}
        <EmptyState icon="fileText" title="No se pudo cargar" message="La cotización no existe o hubo un problema al cargarla." />
      </div>
    );
  }
  if (cot.estado !== 'APROBADA') {
    return (
      <div>
        {header}
        <EmptyState
          icon="alertTriangle"
          title="No se puede ajustar"
          message="Solo se puede ajustar la renta de una cotización aprobada."
        />
      </div>
    );
  }

  const inicio = factura?.periodoRentaInicio ?? cot.periodoRentaInicio;
  const fin = factura?.periodoRentaFin ?? cot.periodoRentaFin;

  return (
    <div>
      {header}
      <AjusteRentaForm
        cotizacion={cot}
        fechaInicioDefault={inicio ? isoToFechaSV(inicio) : ''}
        fechaFinDefault={fin ? isoToFechaSV(fin) : ''}
      />
    </div>
  );
}
