// ============================================================
// Categorías administrables (feat/categorias-administrables)
// ============================================================

// Cuatro contextos posibles; el backend valida que solo lleguen estos valores.
export type TipoCategoria = 'EQUIPO' | 'HERRAMIENTA' | 'CONSUMIBLE' | 'MANTENIMIENTO';

export interface Categoria {
  id: string;
  tipo: TipoCategoria;
  nombre: string;
  // Prefijo generado por el backend (p.ej. "COM", "EQP") — read-only desde el frontend.
  prefijoCodigo: string;
  orden: number;
  activo: boolean;
}

// Unión discriminada sobre `success` para que TypeScript estreche el tipo automáticamente:
// tras `if (res.success)`, `data` está garantizado; en el else, `error` está garantizado.
export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; details?: unknown[] } };

// Tipo separado para listas paginadas porque envuelven data en un array e incluyen
// meta — mezclarlos en ApiResponse<T[]> perdería el campo meta.
export type PaginatedResponse<T> = {
  success: true;
  data: T[];
  // totalCotizaciones solo viene en /cotizaciones?agrupar=true, donde total cuenta grupos.
  meta: { page: number; limit: number; total: number; totalCotizaciones?: number };
};

// Forma del usuario devuelta por login y renovación de token.
// `rol` controla todos los chequeos de permisos en la UI
// (ocultar/deshabilitar controles de escritura para VISUALIZADOR, etc.).
export type User = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  rol: 'ADMIN' | 'GERENTE' | 'OPERADOR' | 'LOGISTICA' | 'VISUALIZADOR';
};

// Notificaciones del usuario autenticado — mostradas en el dropdown del topbar.
// Shape derivado del modelo Prisma `Notificacion`. El backend devuelve los registros
// con `findMany` sin transform, así que los nombres deben coincidir con la BD —
// nombres distintos (texto/meta/creadoEn) producían divs vacíos en runtime.
export type Notificacion = {
  id: string;
  usuarioId: string;
  // Discriminador del evento (COTIZACION_APROBADA, FACTURA_EMITIDA, etc.).
  // El frontend deriva el ícono a partir de este string vía un lookup map.
  tipo: string;
  titulo: string;
  mensaje: string;
  leida: boolean;
  // URL relativa al recurso (ej. `/cotizaciones/cmpx…`). El topbar la usa para
  // navegar al hacer click sobre la notificación.
  enlace: string | null;
  createdAt: string;
};

import type { DiaSemana } from '@/lib/dias-semana';
import type { TipoDocumentoCliente } from '@/lib/format-documentos';

export type Cliente = {
  id: string;
  tipo: 'EMPRESA' | 'PARTICULAR' | 'INTERNACIONAL';
  razonSocial?: string;
  nombreComercial?: string;
  nombre?: string;
  apellido?: string;
  tipoDocumento?: 'DUI' | 'NIT' | 'PASAPORTE' | 'CARNET_RESIDENTE' | 'OTRO' | null;
  numeroDocumento?: string | null;
  ncr?: string;
  // Datos de exportación (solo tipo INTERNACIONAL) — recipient del FEX.
  tipoPersona?: 'NATURAL' | 'JURIDICA' | null;
  codPais?: string | null;
  tamanoContribuyente?: 'GRANDE' | 'MEDIANO' | 'OTROS' | null;
  ocupacion?: string;
  sector?: string;
  actividadEconomica?: string;
  departamento?: string | null;
  municipio?: string | null;
  distrito?: string;
  complemento?: string;
  telefono?: string;
  email?: string;
  notas?: string;
  estado: 'ACTIVO' | 'INACTIVO' | 'PROSPECTO';
  facturado?: string;
  // proyectos era un campo plano que el backend nunca devolvio — siempre era
  // undefined y caia al ?? 0. Ahora el detalle devuelve _count.proyectos.
  // Lo mantenemos opcional como fallback historico.
  proyectos?: number;
  _count?: { proyectos?: number };
  // Indica si el cliente opera bajo el regimen de QUEDAN — afecta la generacion
  // de facturas (fecha de entrega de factura requerida) y los reportes.
  manejaQuedan: boolean;
  // Días en que recibe facturas físicas (QUEDAN). Vacío si manejaQuedan = false.
  diasRecepcionQuedan: DiaSemana[];
};

export type Contacto = {
  id: string;
  clienteId: string;
  cliente?: {
    // Incluye INTERNACIONAL para que ClienteCard (ContactoDetalle) pueda rutear
    // el nombre por el helper canónico `nombreCliente()` sin angostar el tipo.
    tipo?: 'EMPRESA' | 'PARTICULAR' | 'INTERNACIONAL';
    razonSocial?: string;
    nombre?: string;
    apellido?: string;
    estado?: 'ACTIVO' | 'INACTIVO' | 'PROSPECTO';
    tipoDocumento?: 'DUI' | 'NIT' | 'PASAPORTE' | 'CARNET_RESIDENTE' | 'OTRO' | null;
    numeroDocumento?: string | null;
    departamento?: string;
    telefono?: string;
  };
  nombre: string;
  apellido?: string;
  cargo?: string;
  tipoContacto: 'PRINCIPAL' | 'SECUNDARIO' | 'SOLICITANTE' | 'FACTURACION' | 'OPERATIVO';
  telefono?: string;
  email?: string;
  notas?: string;
  activo: boolean;
};

// ============================================================
// Equipos (Rama 5)
// ============================================================

export type EstadoEquipo =
  | 'DISPONIBLE'
  | 'RENTADO'        // gestionado por el módulo de cotizaciones
  | 'MANTENIMIENTO'  // gestionado por el módulo de mantenimientos
  | 'USO_INTERNO'
  | 'PERDIDO'        // lo fija la recepción; solo sale a DISPONIBLE o INACTIVO
  | 'INACTIVO';

// Solo estos 3 estados son cambiables desde la UI; el backend valida los otros
// como gestionados internamente y rechaza intentos de modificarlos manualmente.
export type EstadoEquipoEditable = 'DISPONIBLE' | 'USO_INTERNO' | 'INACTIVO';

export type FichaTecnica = Record<string, string>;

export type Equipo = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  // El backend ahora devuelve categoriaId + relacion categoria en lugar del enum plano.
  categoriaId: string;
  categoria?: { id: string; nombre: string };
  estado: EstadoEquipo;
  // Solo viene en el detalle y es no nula únicamente con estado PERDIDO.
  perdidaActual?: PerdidaActual | null;
  marca: string | null;
  modelo: string | null;
  anoFabricacion: number | null;
  imagenUrl: string | null;
  fichaTecnica: FichaTecnica | null;
  // El backend serializa los Decimal como strings para preservar precisión;
  // convertir con decimal.js, no con parseFloat.
  tarifaDia: string;
  tarifaSemana: string;
  tarifaMes: string;
  activo: boolean;
  notas: string | null;
  bodegaId: string;
  bodega?: { id: string; nombre: string; parentId: string | null };
  createdAt: string;
  updatedAt: string;
};

export type CrearEquipoDto = {
  prefijo: string;
  nombre: string;
  descripcion?: string;
  categoriaId: string;
  bodegaId: string;
  marca?: string;
  modelo?: string;
  anoFabricacion?: number;
  tarifaDia: number;
  tarifaSemana: number;
  tarifaMes: number;
  notas?: string;
  fichaTecnica?: FichaTecnica;
  datosCompra?: DatosCompraDto;
};

export type MoverBodegaDto = {
  bodegaDestinoId: string;
  notas?: string;
};

export type ActualizarEquipoDto = Partial<Omit<CrearEquipoDto, 'prefijo'>>;

export type FiltrosEquipos = {
  page?: number;
  limit?: number;
  search?: string;
  categoriaId?: string;
  estado?: EstadoEquipo;
  incluirInactivos?: boolean;
};

// Adjunto del mantenimiento. archivoUrl viene presignada por el backend
// y expira; no reusarla mas alla del render actual.
export type MantenimientoAdjunto = {
  id:            string;
  nombreArchivo: string;
  mimeType:      string;
  tamaño:        number;
  archivoUrl:    string | null;
  createdAt:     string;
};

export type TipoMantenimiento   = 'PREVENTIVO' | 'CORRECTIVO' | 'EMERGENCIA';
export type EstadoMantenimiento = 'ACTIVO' | 'COMPLETADO';

export type MantenimientoRepuesto = {
  id:           string;
  cantidad:     number;
  consumibleId?: string | null;
  bodegaId?:    string | null;
  descripcion?: string | null;
  proveedorId?: string | null;
  costoCompra?: string | null; // Decimal string
  fechaCompra?: string | null;
};

export type Mantenimiento = {
  id:                   string;
  tipo:                 TipoMantenimiento;
  // El backend ahora devuelve categoriaId + relacion categoria en lugar del enum plano.
  categoriaId:          string;
  categoria?:           { id: string; nombre: string };
  estado:               EstadoMantenimiento;
  tecnico:              string;
  motivo:               string;
  diagnostico?:         string | null;
  trabajoRealizado?:    string | null;
  observaciones?:       string | null;
  horometro:            string | null;        // Decimal serializado
  costoEstimado:        string | null;        // Decimal serializado
  costoReal:            string | null;        // Decimal serializado
  repuestos:            MantenimientoRepuesto[];
  proximoMantenimiento: string | null;        // ISO datetime
  observacionesSalida:  string | null;
  fechaEntrada:         string;               // ISO datetime
  fechaSalida:          string | null;
  equipoId:             string | null;
  herramientaUnidadId:  string | null;
  equipo: { id: string; codigo: string; nombre: string } | null;
  herramientaUnidad: {
    id:              string;
    codigoInterno:   string;
    herramientaTipo: { id: string; nombre: string };
  } | null;
  adjuntos:  MantenimientoAdjunto[];
  createdAt: string;
  updatedAt: string;
};

export type FiltrosMantenimientos = {
  page?:                number;
  limit?:               number;
  equipoId?:            string;
  herramientaUnidadId?: string;
  estado?:              EstadoMantenimiento;
  tipo?:                TipoMantenimiento;
  categoriaId?:         string;
};

export type CrearMantenimientoDto = {
  equipoId?:             string;
  herramientaUnidadId?:  string;
  tipo:                  TipoMantenimiento;
  categoriaId:           string;
  tecnico:               string;
  motivo:                string;
  horometro?:            number;
  costoEstimado:         number;
  proximoMantenimiento?: string;
};

export type ActualizarMantenimientoDto = {
  tecnico?:              string;
  motivo?:               string;
  horometro?:            number;
  costoEstimado?:        number;
  proximoMantenimiento?: string | null;
};

export type RegistrarSalidaDto = {
  costoReal?:            number;
  observacionesSalida?:  string;
  diagnostico?:          string;
  trabajoRealizado?:     string;
  observaciones?:        string;
  repuestos?: Array<{
    cantidad:      number;
    consumibleId?: string;
    bodegaId?:     string;
    descripcion?:  string;
    proveedorId?:  string;
    costoCompra?:  number;
    fechaCompra?:  string;
  }>;
};

// Fila del historial de rentas — usado tanto en el detalle de equipo
// como en el de unidad de herramienta. El backend devuelve cliente con
// los 5 campos para que el componente componga el nombre segun tipo
// (EMPRESA -> razonSocial; PARTICULAR -> nombre + apellido), igual que
// en cotizaciones y facturas.
export type HistorialRentaItem = {
  cotizacionId: string;
  numeroCotizacion: string;
  fechaAprobacion: string | null;
  cliente: {
    id: string;
    tipo: 'EMPRESA' | 'PARTICULAR';
    razonSocial: string | null;
    nombre: string | null;
    apellido: string | null;
  };
  periodo: PeriodoItem | null;
  periodoCustomLabel: string | null;
  fechaServicio: string | null;
};

// ============================================================
// Herramientas & Consumibles (Rama 6)
// ============================================================

export type EstadoHerramienta =
  | 'DISPONIBLE'
  | 'RENTADA'       // gestionado por actas
  | 'MANTENIMIENTO' // gestionado por el módulo de mantenimientos
  | 'USO_INTERNO'
  | 'PERDIDO'       // la fija la recepción; solo sale a DISPONIBLE o INACTIVO
  | 'INACTIVO';

// Subconjunto de estados que el backend acepta vía PATCH /unidades/:id/estado.
// El otro (RENTADA) lo maneja el sistema y el UI no debe ofrecerlo.
export type EstadoUnidadEditable =
  | 'DISPONIBLE'
  | 'MANTENIMIENTO'
  | 'USO_INTERNO'
  | 'INACTIVO';

export type HerramientaTipo = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  // El backend ahora devuelve categoriaId + relacion categoria en lugar del enum plano.
  categoriaId: string;
  categoria?: { id: string; nombre: string };
  // Decimal serializado como string — usar decimal.js para operar, formatCurrency para mostrar.
  tarifaDia: string;
  tarifaSemana: string;
  tarifaMes: string;
  activo: boolean;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
  // El backend del detalle (`GET /herramientas/:id`) incluye `unidades` y/o `_count`.
  unidades?: HerramientaUnidad[];
  _count?: { unidades?: number };
  // Campos calculados por el endpoint LIST (GET /herramientas): el backend
  // hace destructure de `_count` y `unidades` y los reemplaza por estos dos.
  totalUnidades?: number;
  unidadesDisponibles?: number;
  // Disponibilidad EFECTIVA (física − comprometida por cotizaciones aprobadas
  // sin despachar), presente en el LIST y el detalle. Es lo que valida la
  // aprobación; usarla para decidir si se puede rentar, no unidadesDisponibles.
  disponibles?: number;
};

export type HerramientaUnidad = {
  id: string;
  codigoInterno: string;
  herramientaTipoId: string;
  estado: EstadoHerramienta;
  perdidaActual?: PerdidaActual | null;
  notas: string | null;
  bodegaId: string;
  bodega?: { id: string; nombre: string; parentId: string | null };
  createdAt: string;
  updatedAt: string;
};

export type CrearHerramientaTipoDto = {
  codigo?: string;
  nombre: string;
  descripcion?: string;
  categoriaId: string;
  tarifaDia: number;
  tarifaSemana: number;
  tarifaMes: number;
  notas?: string;
};

export type ActualizarHerramientaTipoDto = Partial<
  Omit<CrearHerramientaTipoDto, 'codigo'>
>;

export type FiltrosHerramientas = {
  page?: number;
  limit?: number;
  search?: string;
  categoriaId?: string;
  activo?: boolean;
};

export type CrearUnidadDto = { bodegaId: string; notas?: string; datosCompra?: DatosCompraDto };

export type FiltrosUnidades = { estado?: EstadoHerramienta };

export type Consumible = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  // El backend ahora devuelve categoriaId + relacion categoria en lugar del enum plano.
  categoriaId: string;
  categoria?: { id: string; nombre: string };
  precioUnitario: string;
  stockActual: number;
  stockMinimo: number;
  unidad: string;
  activo: boolean;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StockInicialPorBodega = {
  bodegaId: string;
  cantidad: number;
};

export type CrearConsumibleDto = {
  codigo: string;
  nombre: string;
  descripcion?: string;
  categoriaId: string;
  precioUnitario: number;
  // Stock inicial distribuido por bodega — reemplaza al stockActual único.
  stockInicial?: StockInicialPorBodega[];
  stockMinimo: number;
  unidad: string;
  notas?: string;
  datosCompra?: DatosCompraDto;
};

// stockActual no es editable vía PUT — el backend lo rechaza, se ajusta solo
// vía PATCH /:id/stock (ver AjusteStockDto) y queda distribuido por bodega.
export type ActualizarConsumibleDto = Partial<
  Omit<CrearConsumibleDto, 'codigo' | 'stockInicial'>
>;

export type FiltrosConsumibles = {
  page?: number;
  limit?: number;
  search?: string;
  categoriaId?: string;
  activo?: boolean;
  stockBajo?: boolean;
};

export type AjusteStockDto = {
  // Bodega donde aplica el ajuste — el stock vive distribuido por bodega.
  bodegaId: string;
  // El backend valida que sea entero != 0; positivo = entrada, negativo = salida.
  delta: number;
  motivo: string;
  datosCompra?: DatosCompraDto;
};

export type TransferirStockDto = {
  bodegaOrigenId: string;
  bodegaDestinoId: string;
  cantidad: number;
  notas?: string;
};

// ============================================================
// Andamios (Rama 7) — PiezaTipo + CuerpoTipo
// ============================================================

export type PiezaTipo = {
  id: string;
  nombre: string;
  descripcion: string | null;
  // Inventario interno. stockActual cambia vía PATCH /:id/stock (con motivo auditado),
  // no vía PUT — el form de editar no debe enviarlo.
  stockActual: number;
  stockMinimo: number;
  // Decimal serializado como string — usar decimal.js para operar, formatCurrency para mostrar.
  tarifaDia: string;
  tarifaSemana: string;
  tarifaMes: string;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
};

// CuerpoComponente viene anidado dentro de CuerpoTipo. El backend usa un select
// con sólo estos campos de piezaTipo (no devuelve tarifas ni stockMinimo aquí).
export type CuerpoComponente = {
  id: string;
  cantidad: number;
  piezaTipo: {
    id: string;
    nombre: string;
    stockActual: number;
    activo: boolean;
  };
};

export type CuerpoTipo = {
  id: string;
  nombre: string;
  descripcion: string | null;
  // Tarifas propias del cuerpo (precio diario por tramo), independientes de las piezas.
  tarifaDia: string;
  tarifaSemana: string;
  tarifaMes: string;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
  componentes: CuerpoComponente[];
  // Calculado por backend: mínimo de floor(pieza.stockActual / componente.cantidad)
  // entre todos los componentes. 0 si alguna pieza está inactiva.
  stockCuerposDisponibles: number;
};

export type CrearPiezaTipoDto = {
  nombre: string;
  descripcion?: string;
  // Stock inicial por bodega — reemplaza al stockActual único.
  stockInicial?: StockInicialPorBodega[];
  stockMinimo?: number;
  tarifaDia: number;
  tarifaSemana: number;
  tarifaMes: number;
};

// Editar omite stockActual: el backend lo rechaza, y los ajustes van por el endpoint
// dedicado (que requiere motivo y queda auditado).
export type ActualizarPiezaTipoDto = {
  nombre?: string;
  descripcion?: string;
  stockMinimo?: number;
  tarifaDia?: number;
  tarifaSemana?: number;
  tarifaMes?: number;
};

export type AjusteStockPiezaDto = {
  bodegaId: string;
  delta: number;       // entero != 0; positivo = entrada, negativo = salida
  motivo: string;
};

export type CrearCuerpoTipoDto = {
  nombre: string;
  descripcion?: string;
  tarifaDia: number;
  tarifaSemana: number;
  tarifaMes: number;
  componentes: { piezaTipoId: string; cantidad: number }[];
};

export type ActualizarCuerpoTipoDto = {
  nombre?: string;
  descripcion?: string;
  tarifaDia?: number;
  tarifaSemana?: number;
  tarifaMes?: number;
  // Si se envía, reemplaza el BOM completo (delete + recreate atomicos en backend).
  componentes?: { piezaTipoId: string; cantidad: number }[];
};

export type FiltrosPiezas = {
  stockBajo?: boolean;
  incluirInactivos?: boolean;
};

export type FiltrosCuerpos = {
  incluirInactivos?: boolean;
};

export type ExpandirCuerpoDto = {
  cantidad: number;
};

// Resultado de POST /cuerpos/:id/expandir — preview de cuántas piezas se necesitarían. No muta stock.
export type ExpandirCuerpoItem = {
  tipoPiezaId: string;
  nombre: string;
  cantidad: number;          // comp.cantidad * dto.cantidad
};

// ============================================================
// Servicios (Rama 8)
// ============================================================

export type Servicio = {
  id: string;
  codigo: string;          // SV-001, autogenerado por el backend
  nombre: string;
  descripcion: string | null;
  // Decimal serializado como string — usar decimal.js para operar, formatCurrency para mostrar.
  tarifaBase: string;
  unidad: string;          // texto libre (hora, día, m², proyecto…)
  activo: boolean;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CrearServicioDto = {
  nombre: string;
  descripcion?: string;
  tarifaBase: number;
  unidad: string;
  notas?: string;
};

// El backend rechaza cambios de `codigo`; lo dejamos fuera del DTO de edición.
export type ActualizarServicioDto = Partial<CrearServicioDto>;

export type FiltrosServicios = {
  page?: number;
  limit?: number;
  search?: string;
  activo?: boolean;
};

// ============================================================
// Bodegas (Rama 9)
// ============================================================

// Forma embebida en Bodega (GET /bodegas/:id) — el backend hace un select
// reducido que omite timestamps; no agregarlos sin actualizar también el
// backend.
export type BodegaZona = {
  id: string;
  nombre: string;
  descripcion: string | null;
  activa: boolean;
};

export type Bodega = {
  id: string;
  nombre: string;
  descripcion: string | null;
  direccion: string | null;
  ciudad: string | null;
  activa: boolean;
  // No viene en GET /bodegas (el listado solo trae principales y el backend
  // omite el campo en su `select`). Sí viene en GET /bodegas/:id como
  // string|null. Marcarlo opcional refleja esa dualidad de shapes.
  parentId?: string | null;
  // tipo y proyectoId vienen del backend (E8) — opcionales para compatibilidad
  // con datos que lleguen sin el campo (bodegas antiguas sin migración).
  tipo?: 'PRINCIPAL' | 'ZONA' | 'PROYECTO';
  proyectoId?: string | null;
  createdAt: string;
  updatedAt: string;
  // zonas viene poblado por GET /bodegas/:id (solo si es principal).
  zonas?: BodegaZona[];
  // _count viene poblado por GET /bodegas (listado).
  _count?: { zonas: number };
};

export type CrearBodegaDto = {
  nombre: string;
  descripcion?: string;
  direccion?: string;
  ciudad: string;
};

export type ActualizarBodegaDto = Partial<CrearBodegaDto>;

export type CrearZonaDto = {
  nombre: string;
  descripcion?: string;
};

export type ActualizarZonaDto = Partial<CrearZonaDto>;

// ============================================================
// Proyectos (Rama 9)
// ============================================================

// PAUSADO no aparecía en el plan original pero el backend lo soporta como
// estado intermedio. La máquina de estados completa está documentada en
// el spec (docs/superpowers/specs/2026-05-24-bodegas-proyectos-design.md).
export type EstadoProyecto = 'ACTIVO' | 'PAUSADO' | 'COMPLETADO' | 'CANCELADO';

export type Proyecto = {
  id: string;
  clienteId: string;
  nombre: string;
  descripcion: string | null;
  // Texto compuesto por UbicacionInput: "${detalle}, ${distrito}, ${departamento}".
  ubicacion: string;
  estado: EstadoProyecto;
  createdAt: string;
  updatedAt: string;
  // Embebido por GET /proyectos/:id.
  // Para clientes EMPRESA el campo `nombre` puede ser null; mostrar
  // razonSocial como fallback.
  cliente?: { id: string; razonSocial: string | null; nombre: string | null };
  _count?: { cotizaciones: number };
  // KPIs computados por el backend solo en GET /proyectos/:id.
  // Los montos son Decimal serializados como strings — usar decimal.js.
  kpis?: {
    // Cuando no hay filas agregadas el backend devuelve el número 0 (no "0"),
    // pero los Decimal serializados llegan como string. Cualquier consumidor
    // debe pasar el valor por `new Decimal(...)` antes de operar.
    totalCotizado: string | number;
    totalFacturado: string | number;
    equiposEnObra: number;
  };
};

export type CrearProyectoDto = {
  nombre: string;
  descripcion?: string;
  ubicacion: string;
};

export type ActualizarProyectoDto = Partial<CrearProyectoDto>;

// El backend de proyectos no acepta paginación porque el listado es siempre
// por cliente (sub-recurso) — el cliente raramente tiene >50 proyectos.
export type FiltrosProyectos = {
  estado?: EstadoProyecto;
};

// ============================================================
// Cotizaciones (Rama 10)
// ============================================================

// CANCELADA es estado terminal asignado automaticamente al anular la factura
// generada por la cotizacion. Libera el inventario reservado y no permite
// re-aprobacion — si se quiere rehacer la venta, crear una nueva cotizacion.
export type EstadoCotizacion = 'BORRADOR' | 'ENVIADA' | 'APROBADA' | 'RECHAZADA' | 'CANCELADA' | 'DESCARTADA';

export type TipoItemCotizacion =
  | 'EQUIPO'
  | 'HERRAMIENTA'
  | 'SERVICIO'
  | 'CONSUMIBLE'
  | 'PIEZA_ANDAMIO'
  | 'CUERPO_ANDAMIO'
  | 'CUSTOM';

export type PeriodoItem = 'DIA' | 'SEMANA' | 'QUINCENA' | 'MES' | 'CUSTOM';

export type TipoDocumentoFiscal = 'CF' | 'CCF' | 'SUJETO_EXCLUIDO' | 'FEX';

export type CondicionesPago = 'CONTADO' | 'CREDITO' | 'OTRO';

// Condición de pago de FACTURA — facturas nuevas solo aceptan estos dos;
// OTRO puede aparecer en históricas backfilleadas desde la cotización.
export type CondicionPagoFactura = 'CONTADO' | 'CREDITO' | 'OTRO';

export type CotizacionItem = {
  id: string;
  cotizacionId: string;
  tipo: TipoItemCotizacion;
  descripcion: string;
  // Separamos unidades fisicas (cuantos equipos/herramientas) de dias de renta.
  // Sustituye al antiguo `cantidad` plano para soportar tarifas por dia mas precisas.
  cantidadUnidades: number;
  cantidadDias: number;
  periodo: PeriodoItem;
  periodoCustomLabel: string | null;
  // Decimales serializados como string — usar decimal.js para operar.
  tarifaCatalogo: string;
  tarifaCustom: string | null;
  tarifaAplicada: string;
  esTarifaCustom: boolean;
  subtotal: string;
  orden: number;
  fechaServicio: string | null;
  tecnicoAsignado: string | null;
  equipoId: string | null;
  herramientaTipoId: string | null;
  servicioId: string | null;
  consumibleId: string | null;
  piezaTipoId: string | null;
  cuerpoTipoId: string | null;
  // Pieza hija de un ítem CUERPO_ANDAMIO: va a $0 y se muestra bajo su cuerpo.
  cuerpoItemPadreId: string | null;
  // Renovación: ítem de la cotización anterior que este renueva. null = inventario nuevo.
  cotizacionItemOrigenId: string | null;
  // Ya salió en un acta (o lo renovó otra cotización): el ajuste no puede eliminarlo ni subirle unidades.
  despachado?: boolean;
  // Solo viene en GET /cotizaciones/:id; otras respuestas con items no lo incluyen.
  equipo?: { id: string; codigo: string; nombre: string; estado: EstadoEquipo } | null;
  // Solo viene en el detalle de cotización y de factura.
  servicio?: { unidad: string } | null;
};

// Forma reducida devuelta por GET /cotizaciones (lista).
export type CotizacionListItem = {
  id: string;
  numeroCotizacion: string;
  estado: EstadoCotizacion;
  total: string;
  fechaCreacion: string;
  fechaVencimiento: string;
  // El backend devuelve los 5 campos para que el frontend componga el label segun
  // tipo: EMPRESA -> razonSocial, PARTICULAR -> nombre + apellido.
  cliente: {
    id: string;
    tipo: 'EMPRESA' | 'PARTICULAR';
    razonSocial: string | null;
    nombre: string | null;
    apellido: string | null;
  };
  creadoPor: { id: string; nombre: string; apellido: string };
  _count: { items: number };
};

// Forma completa devuelta por GET /cotizaciones/:id.
export type Cotizacion = {
  id: string;
  numeroCotizacion: string;
  clienteId: string;
  proyectoId: string | null;
  contactoSolicitanteId: string | null;
  contactoFacturacionId: string | null;
  estado: EstadoCotizacion;
  condicionesPago: CondicionesPago | null;
  tipoDocumentoFiscal: TipoDocumentoFiscal | null;
  porcentajeIva: string;
  exentoIva: boolean;
  requiereFirma: boolean;
  depositoPorcentaje: string | null;
  depositoMonto: string | null;
  subtotal: string;
  montoIva: string;
  total: string;
  notas: string | null;
  notasInternas: string | null;
  esVentaPerdida: boolean;
  fechaCreacion: string;
  fechaEnvio: string | null;
  fechaVencimiento: string;
  fechaAprobacion: string | null;
  creadoPor: { id: string; nombre: string; apellido: string; email: string };
  cliente: {
    id: string;
    tipo: 'EMPRESA' | 'PARTICULAR';
    razonSocial: string | null;
    nombre: string | null;
    apellido: string | null;
    tipoDocumento: 'DUI' | 'NIT' | 'PASAPORTE' | 'CARNET_RESIDENTE' | 'OTRO' | null;
    numeroDocumento: string | null;
    email: string | null;
    telefono: string | null;
    // El backend incluye el cliente completo en el GET de cotizacion; manejaQuedan
    // lo necesita el modal "Generar factura" para inicializar el toggle QUEDAN.
    manejaQuedan: boolean;
    diasRecepcionQuedan: DiaSemana[];
  };
  proyecto: { id: string; nombre: string } | null;
  contactoSolicitante: { id: string; nombre: string; apellido: string | null; email: string | null } | null;
  contactoFacturacion: { id: string; nombre: string; apellido: string | null; cargo: string | null } | null;
  items: CotizacionItem[];
  factura: { id: string; numeroFactura: string; estado: string } | null;
  actaEntregaOrigenId: string | null;
  actaEntregaOrigen?: { id: string; numeroActa: string } | null;
  // Rango de renta a nivel cotización — respalda el default que se copia al acta
  // y a la factura al despachar/emitir.
  periodoRentaInicio: string | null;
  periodoRentaFin: string | null;
  // Hermanas del mismo consecutivo (variantes con sufijo -B..-Z). El backend
  // siempre lo devuelve ([] cuando no hay variantes).
  variantes: { id: string; numeroCotizacion: string; estado: EstadoCotizacion; total: string }[];
};

export type CrearCotizacionDto = {
  clienteId: string;
  proyectoId?: string;
  contactoSolicitanteId?: string;
  tipoDocumentoFiscal?: TipoDocumentoFiscal;
  contactoFacturacionId?: string;
  notas?: string;
  notasInternas?: string;
  porcentajeIva?: number;
  exentoIva?: boolean;
  requiereFirma?: boolean;
  fechaVencimiento?: string;
  // Mutuamente excluyentes — validado por Zod y por el backend.
  depositoPorcentaje?: number;
  // null quita el depósito; omitirlo lo deja como está.
  depositoMonto?: number | null;
  // YYYY-MM-DD plano (el backend lo ancla a medianoche SV). Van las dos o ninguna; null limpia.
  periodoRentaInicio?: string | null;
  periodoRentaFin?: string | null;
};

export type ActualizarCotizacionDto = Partial<CrearCotizacionDto>;

export type FiltrosCotizaciones = {
  page?: number;
  limit?: number;
  clienteId?: string;
  proyectoId?: string;
  estado?: EstadoCotizacion;
  search?: string;
  agrupar?: boolean;
  // Oculta CANCELADA, RECHAZADA y DESCARTADA; el backend lo ignora si viene `estado`.
  ocultarAnuladas?: boolean;
};

// Discriminated union por `tipo` — espeja exactamente el schema de Zod del backend.
export type AgregarItemDto =
  | {
      tipo: 'EQUIPO';
      equipoId: string;
      // Siempre 1: cada Equipo es una unidad fisica unica. El backend ahora
      // rechaza cualquier otro valor; el frontend ni siquiera expone el input.
      cantidadUnidades?: 1;
      cantidadDias?: number;
      periodo?: PeriodoItem;
      periodoCustomLabel?: string;
      tarifaCustom?: string;
      descripcion?: string;
      fechaServicio?: string;
      tecnicoAsignado?: string;
      orden?: number;
    }
  | {
      tipo: 'HERRAMIENTA';
      herramientaTipoId: string;
      cantidadUnidades: number;
      cantidadDias?: number;
      periodo?: PeriodoItem;
      periodoCustomLabel?: string;
      tarifaCustom?: string;
      descripcion?: string;
      fechaServicio?: string;
      tecnicoAsignado?: string;
      orden?: number;
    }
  | {
      tipo: 'SERVICIO';
      servicioId: string;
      cantidadUnidades?: number;
      // SERVICIO no se renta por dias: el backend rechaza cualquier valor distinto de 1.
      cantidadDias?: 1;
      tarifaCustom?: string;
      descripcion?: string;
      fechaServicio?: string;
      tecnicoAsignado?: string;
      orden?: number;
    }
  | {
      tipo: 'CONSUMIBLE';
      consumibleId: string;
      cantidadUnidades: number;
      // CONSUMIBLE no se renta por dias: el backend rechaza cualquier valor distinto de 1.
      cantidadDias?: 1;
      tarifaCustom?: string;
      descripcion?: string;
      orden?: number;
    }
  | {
      tipo: 'PIEZA_ANDAMIO';
      piezaTipoId: string;
      cantidadUnidades: number;
      cantidadDias?: number;
      periodo?: PeriodoItem;
      periodoCustomLabel?: string;
      tarifaCustom?: string;
      descripcion?: string;
      fechaServicio?: string;
      orden?: number;
    }
  | {
      tipo: 'CUERPO_ANDAMIO';
      cuerpoTipoId: string;
      cantidadUnidades: number;
      cantidadDias?: number;
      periodo?: PeriodoItem;
      periodoCustomLabel?: string;
      tarifaCustom?: string;
      descripcion?: string;
      orden?: number;
    }
  | {
      tipo: 'CUSTOM';
      descripcion: string;
      cantidadUnidades: number;
      cantidadDias?: number;
      tarifaCustom: string; // requerido
      periodo?: PeriodoItem;
      periodoCustomLabel?: string;
      orden?: number;
    };

export type EditarItemDto = {
  cantidadUnidades?: number;
  cantidadDias?: number;
  periodo?: PeriodoItem;
  periodoCustomLabel?: string;
  tarifaCustom?: string | null;
  descripcion?: string;
  fechaServicio?: string | null;
  tecnicoAsignado?: string | null;
  orden?: number;
};

// ============================================================
// Facturas (Rama 11)
// ============================================================

export type EstadoFactura =
  | 'PENDIENTE'
  | 'PARCIAL'
  | 'PAGADA'
  | 'VENCIDA'
  | 'ANULADA';

// PAGADA no esta — el backend la asigna automaticamente cuando los pagos
// cubren el total. El endpoint PATCH /:id/estado la rechaza si se envia.
export type EstadoFacturaEditable =
  | 'PENDIENTE'
  | 'PARCIAL'
  | 'VENCIDA'
  | 'ANULADA';

export type EstadoDTE =
  | 'PENDIENTE'
  | 'PROCESANDO'
  | 'APROBADO'
  | 'RECHAZADO'
  | 'ANULADO';

export type TipoDTE = 'FC' | 'CCF' | 'SUJETO_EXCLUIDO' | 'FEX';

// FSE (SUJETO_EXCLUIDO) pasó a ser documento de compras (módulo /fse) — el
// flujo de ventas solo puede emitir FC/CCF/FEX. TipoDTE (lectura) conserva
// SUJETO_EXCLUIDO para que facturas históricas con FSE sigan mostrando su badge.
// Fase 2: FEX ya se puede emitir (antes solo se podía asignar al generar).
export type TipoDTEEmitible = 'FC' | 'CCF' | 'FEX';

// FEX es asignable al GENERAR la factura de un cliente internacional. Queda
// igual a TipoDTEEmitible (fase 2) — se mantienen como tipos separados porque
// documentan momentos distintos del flujo (generar vs. emitir).
export type TipoDTEGenerable = 'FC' | 'CCF' | 'FEX';

// El backend tambien acepta ANTICIPO, pero solo lo asigna el servicio de
// cotizaciones al aprobar — la UI no lo expone como opcion al registrar pago.
export type MetodoPago =
  | 'EFECTIVO'
  | 'TRANSFERENCIA'
  | 'CHEQUE'
  | 'TARJETA'
  | 'OTRO'
  | 'ANTICIPO'
  | 'SALDO_A_FAVOR';

// Forma que devuelve FacturaLlama y persistimos en dteRespuestaMH:
// { id, controlNumber, status, mhResponse: { data: {...}, status, statusText } }.
// La data del rechazo del MH viene anidada en mhResponse.data con codigoMsg
// (no 'codigo'), descripcionMsg y un array observaciones.
export type DteRespuestaMH =
  | {
      id?: string;
      controlNumber?: string | null;
      status?: string;
      mhResponse?: {
        data?: {
          estado?: string;
          codigoMsg?: string;
          descripcionMsg?: string;
          observaciones?: string[];
        };
        status?: number;
        statusText?: string;
      };
    }
  | null;

// Forma reducida del listado GET /facturas — solo los campos del select.
// cliente trae los 5 campos para que la tabla componga el nombre segun tipo
// (EMPRESA -> razonSocial; PARTICULAR -> nombre + apellido). Mismo patron
// que CotizacionListItem.
export type FacturaListItem = {
  id: string;
  numeroFactura: string;
  estado: EstadoFactura;
  estadoDTE: EstadoDTE;
  tipoDTE: TipoDTE | null;
  total: string;
  montoPagado: string;
  saldoPendiente: string;
  fechaEmision: string;
  fechaVencimiento: string | null;
  // Campos QUEDAN — la tabla los usa para badge en columna Tipo y para la
  // columna Entrega condicional (visible solo con filtro QUEDAN activo).
  esQuedan: boolean;
  fechaEntregaFactura: string | null;
  fechaEntregaReal: string | null;
  cliente: {
    id: string;
    tipo: 'EMPRESA' | 'PARTICULAR';
    razonSocial: string | null;
    nombre: string | null;
    apellido: string | null;
  };
  cotizacion: { id: string; numeroCotizacion: string };
  contactoFacturacion: { id: string; nombre: string } | null;
};

export type Pago = {
  id: string;
  facturaId: string;
  monto: string;
  fecha: string;
  metodoPago: MetodoPago;
  referencia: string | null;
  notas: string | null;
  createdAt: string;
};

// Acta vinculada — forma minima embebida en factura. RAMA 12 extendera con
// el modulo completo de actas.
export type ActaResumen = {
  id: string;
  numeroActa: string;
  estado: string;
  numeroActaFisico: string | null;
};

// Forma completa devuelta por GET /facturas/:id.
// Envío del DTE oficial (PDF + JSON) al cliente: el último exitoso (automático o manual) o, si ninguno salió, el último fallo.
export type CorreoDte = {
  tipo: 'DTE_APROBADO' | 'DTE_ENVIADO_MANUAL';
  estado: 'ENVIADO' | 'FALLIDO';
  destinatario: string;
  error: string | null;
  createdAt: string;
};

export type Factura = {
  correoDte?: CorreoDte | null;
  id: string;
  numeroFactura: string;
  cotizacionId: string;
  clienteId: string;
  contactoFacturacionId: string | null;
  estado: EstadoFactura;
  condicionPago: CondicionPagoFactura | null;
  // Días de plazo QUEDAN; el vencimiento corre desde la entrega física.
  plazoCredito: number | null;
  fechaEmision: string;
  fechaVencimiento: string | null;
  // Decimales serializados como string — usar decimal.js para operar.
  subtotal: string;
  porcentajeIva: string;
  exentoIva: boolean;
  montoIva: string;
  total: string;
  montoPagado: string;
  saldoPendiente: string;
  tipoDTE: TipoDTE | null;
  estadoDTE: EstadoDTE;
  dteId: string | null;
  dteControlNumber: string | null;
  dteRespuestaMH: DteRespuestaMH;
  notas: string | null;
  // Flujo QUEDAN: la factura se entrega fisicamente al cliente en una fecha
  // posterior. fechaEntregaFactura es la fecha pactada; fechaEntregaReal se
  // sella cuando se marca como entregada.
  esQuedan: boolean;
  fechaEntregaFactura: string | null;
  fechaEntregaReal: string | null;
  periodoRentaInicio: string | null;
  periodoRentaFin: string | null;
  // Folio del talonario físico manual — respaldo del PDF cuando no hay actas
  // despachadas con folio.
  numeroActaFisicoManual: string | null;
  // Datos de exportación (FEX, fase 2) — solo aplican cuando tipoDTE = 'FEX'.
  // Editables mientras estadoDTE sea PENDIENTE o RECHAZADO (ver
  // guardarDatosExportacion en el backend). flete/seguro son Decimal
  // serializados como string — usar decimal.js, no parseFloat.
  recintoFiscal?: string | null;
  regimenExportacion?: string | null;
  incoterms?: string | null;
  flete?: string | null;
  seguro?: string | null;
  transporteConductor?: string | null;
  transporteDocConductor?: string | null;
  transportePlaca?: string | null;
  transporteModalidad?: string | null;
  createdAt: string;
  updatedAt: string;
  cliente: Cliente;
  cotizacion: Pick<
    Cotizacion,
    'id' | 'numeroCotizacion' | 'items' | 'esVentaPerdida'
  > & {
    items: CotizacionItem[];
    // Cliente original de la cotización — puede diferir de `factura.cliente`
    // cuando la factura se emitió a un tercero (receptorClienteId).
    cliente: {
      id: string;
      tipo: 'EMPRESA' | 'PARTICULAR';
      razonSocial: string | null;
      nombre: string | null;
      apellido: string | null;
    };
    // Renovación: la factura no tiene actas propias, pero el acta origen respalda
    // el inventario que ya está en obra. numeroActaFisico es null hasta que el
    // acta se despacha (el folio no existe al crearla).
    actaEntregaOrigen: {
      id: string;
      numeroActa: string;
      numeroActaFisico: string | null;
      estado: EstadoActa;
      fechaEntrega: string | null;
    } | null;
  };
  contactoFacturacion: Contacto | null;
  pagos: Pago[];
  actasEntrega: ActaResumen[];
};

export type FiltrosFacturas = {
  page?: number;
  limit?: number;
  clienteId?: string;
  estado?: EstadoFactura;
  estadoDTE?: EstadoDTE;
  fechaDesde?: string;
  fechaHasta?: string;
  // Filtros del flujo QUEDAN — el backend los acepta como query params.
  esQuedan?: boolean;
  entregaPendiente?: boolean;
  // El backend lo ignora si viene `estado`.
  ocultarAnuladas?: boolean;
};

export type ActualizarFacturaDto = {
  notas?: string;
  fechaVencimiento?: string;
  periodoRentaInicio?: string | null;
  periodoRentaFin?: string | null;
  numeroActaFisicoManual?: string | null;
  plazoCredito?: number;
};

export type CambiarEstadoFacturaDto = {
  estado: EstadoFacturaEditable;
  motivo?: string;
};

export type EmitirDTEDto = {
  tipoDTE: TipoDTEEmitible;
};

export type CambiarTipoDTEDto = {
  tipoDTE: TipoDTEEmitible;
};

// Payload de PATCH /facturas/:id/datos-exportacion (FEX, fase 2). flete y
// seguro van como number — el backend los convierte a Decimal. Si se declara
// algún dato de transporte, el backend exige los 4 juntos (ver datosExportacionSchema).
export type DatosExportacionInput = {
  recintoFiscal: string;
  regimenExportacion: string;
  incoterms?: string;
  flete?: number;
  seguro?: number;
  transporteConductor?: string;
  transporteDocConductor?: string;
  transportePlaca?: string;
  transporteModalidad?: string;
};

// Shape devuelta por PATCH /facturas/:id/datos-exportacion — el backend
// (guardarDatosExportacion en facturas.service.ts) hace un `select` parcial de
// 10 campos, NO una Factura completa (falta cliente/cotizacion/pagos/etc.).
// Tiparlo aparte evita que un futuro setQueryData(['factura', id], data)
// instale una Factura incompleta y rompa la página de detalle.
export type DatosExportacion = Pick<
  Factura,
  | 'id'
  | 'recintoFiscal'
  | 'regimenExportacion'
  | 'incoterms'
  | 'flete'
  | 'seguro'
  | 'transporteConductor'
  | 'transporteDocConductor'
  | 'transportePlaca'
  | 'transporteModalidad'
>;

export type CrearPagoDto = {
  monto: string;
  fecha: string;
  metodoPago: Exclude<MetodoPago, 'ANTICIPO'>;
  referencia?: string;
  notas?: string;
};

// Solo referencia y notas son editables. Monto, fecha y metodoPago no se
// exponen porque cambiarlos rompería la trazabilidad contable. Al menos uno
// de los dos debe venir definido (el backend rechaza con 400 si ambos son
// undefined).
export type ActualizarPagoDto = {
  referencia?: string;
  notas?: string;
};

// ── Listado global de pagos (RAMA 13) ──────────────────────────────────
// Shape devuelta por GET /api/v1/pagos. El backend embebe factura+cliente
// (5 campos del cliente) para evitar requests adicionales y soportar
// la búsqueda libre por número de factura o nombre de cliente.
export type PagoListItem = {
  id: string;
  monto: string;
  fecha: string;
  metodoPago: MetodoPago;
  referencia: string | null;
  notas: string | null;
  createdAt: string;
  factura: {
    id: string;
    numeroFactura: string;
    estado: EstadoFactura;
    cliente: {
      id: string;
      tipo: 'EMPRESA' | 'PARTICULAR';
      razonSocial: string | null;
      nombre: string | null;
      apellido: string | null;
    };
  };
};

export type FiltrosPagos = {
  page?: number;
  limit?: number;
  busqueda?: string;
  metodoPago?: MetodoPago;
  clienteId?: string;
  fechaDesde?: string;
  fechaHasta?: string;
};

// ── Actas y Recepciones (RAMA 12) ─────────────────────────────────────────────

export type ActaItemTipo = 'EQUIPO' | 'HERRAMIENTA' | 'CONSUMIBLE' | 'PIEZA';
export type CondicionItem = 'BUENO' | 'REGULAR' | 'MALO';
export type EstadoActa = 'PENDIENTE' | 'DESPACHADO' | 'ENTREGADO' | 'DEVUELTA_PARCIAL' | 'DEVUELTO';
export type EstadoActaItem = 'PENDIENTE_DEVOLUCION' | 'DEVUELTO' | 'PERDIDO';

export type ActaItem = {
  id: string;
  cotizacionItemId: string;
  // El modal de renovación lo usa para sugerir un período por defecto.
  cotizacionItem: { periodo: PeriodoItem; cantidadDias: number } | null;
  equipo?: { id: string; nombre: string; codigo: string } | null;
  herramientaUnidad?: {
    id: string;
    codigoInterno: string;
    herramientaTipo: { nombre: string };
  } | null;
  consumible?: { id: string; nombre: string } | null;
  piezaTipo?:  { id: string; nombre: string } | null;
  cantidadConsumible?: number | null;
  cantidadRecibida?:   number | null;
  // Pendiente REAL (despachado − ya devuelto en recepciones previas). Solo lo
  // envía GET .../items-pendientes-devolucion para consumibles y piezas de
  // andamio — null para equipos/herramientas (indivisibles, sin seguimiento
  // por cantidad) y undefined en endpoints que no calculan este dato (ej. el
  // detalle de acta).
  cantidadPendiente?: number | null;
  condicionSalida?:    CondicionItem | null;
  observacionesSalida?: string | null;
  horometroSalida?:    string | null;
  combustibleSalida?:  string | null;
  estadoOperacional?:  boolean | null;
  accesoriosCompletos?: boolean | null;
  limpieza?:           boolean | null;
  estado: EstadoActaItem;
};

export type ActaListItem = {
  id: string;
  numeroActa: string;
  numeroActaFisico: string | null;
  estado: EstadoActa;
  // Flujo cotización-first: cotizacionId siempre existe; facturaId queda
  // null hasta que la cotización origen se facture (o nunca si no se factura).
  cotizacionId: string;
  facturaId: string | null;
  fechaDespacho: string | null;
  fechaEntrega: string | null;
  fechaDevolucion: string | null;
  createdAt: string;
  bodegaOrigen: { id: string; nombre: string };
  usuarioDespacho: { id: string; nombre: string; apellido: string } | null;
  // clienteId + cliente ahora vienen también vía cotización — necesario para
  // mostrar el cliente de actas cotización-first (sin factura todavía).
  cotizacion: {
    id: string;
    numeroCotizacion: string;
    clienteId: string;
    cliente: { id: string; razonSocial: string | null; nombre: string | null; apellido: string | null };
  };
  factura?: {
    id: string;
    numeroFactura: string;
    clienteId: string;
    // razonSocial es null para clientes PARTICULAR; el frontend hace fallback
    // a nombre+apellido para renderizar el nombre legible.
    cliente: { id: string; razonSocial: string | null; nombre: string | null; apellido: string | null };
  } | null;
  _count: { items: number };
};

export type Acta = {
  id: string;
  numeroActa: string;
  estado: EstadoActa;
  cotizacionId: string;
  facturaId: string | null;
  bodegaOrigenId: string;
  bodegaOrigen: { id: string; nombre: string };
  direccionEntrega: string | null;
  notas: string | null;
  observacionesSalida: string | null;
  numeroActaFisico: string | null;
  horaDespacho: string | null;
  horaEntrega: string | null;
  fechaDespacho: string | null;
  fechaEntrega: string | null;
  fechaDevolucion: string | null;
  periodoRentaInicio: string | null;
  periodoRentaFin: string | null;
  // Fin del período tal como se entregó y firmó, congelado la primera vez que
  // una renovación extiende el acta. Puede ser null incluso en actas extendidas
  // (actas sin período registrado al entregar) — por eso no sirve como señal de
  // "fue extendida"; para eso está periodoRentaExtendido.
  periodoRentaFinOriginal: string | null;
  // true si al menos una renovación aprobada extendió el período de este acta.
  // Es la señal correcta de "fue extendida" — periodoRentaFinOriginal puede ser
  // null tanto por no haberse extendido nunca como por no tener período original.
  periodoRentaExtendido: boolean;
  usuarioDespacho: { id: string; nombre: string; apellido: string } | null;
  contactoReceptor: { id: string; nombre: string } | null;
  receptorNombre: string | null;
  receptorDocumento: string | null;
  // El backend ahora incluye el cliente vía la cotización — es la única forma
  // de resolver el cliente cuando el acta todavía no tiene factura (facturaId null).
  cotizacion: {
    id: string;
    numeroCotizacion: string;
    clienteId: string;
    cliente: { id: string; razonSocial: string | null; nombre: string | null; apellido: string | null };
  };
  factura?: { id: string; numeroFactura: string; clienteId: string } | null;
  items: ActaItem[];
  renovaciones?: {
    id: string;
    numeroCotizacion: string;
    estado: EstadoCotizacion;
    periodoRentaInicio: string | null;
    periodoRentaFin: string | null;
    factura: { id: string; numeroFactura: string } | null;
  }[];
  createdAt: string;
};

export type FiltrosActas = {
  page?: number;
  limit?: number;
  estado?: EstadoActa;
  busqueda?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  clienteId?: string;
};

// Respuesta de GET /facturas/:id/actas/items-disponibles-despacho.
// Cada elemento es un CotizacionItem (no un ActaEntregaItem). El `id` ES el
// cotizacionItemId que va al DTO al crear el acta. La `cantidad` se usa para
// consumibles/piezas (cantidadConsumible/cantidadRecibida en el acta).
export type ItemDisponibleDespacho = {
  id: string;
  cotizacionId: string;
  equipoId: string | null;
  herramientaTipoId: string | null;
  consumibleId: string | null;
  piezaTipoId: string | null;
  cantidad: number;
  descripcion: string;
  equipo:          { id: string; nombre: string; codigo: string } | null;
  herramientaTipo: { id: string; nombre: string } | null;
  consumible:      { id: string; nombre: string } | null;
  piezaTipo:       { id: string; nombre: string } | null;
};

export type RecepcionItem = {
  id: string;
  actaEntregaItemId: string;
  condicionRetorno?: CondicionItem | null;
  observacionesRetorno?: string | null;
  horometroRetorno?: string | null;
  combustibleRetorno?: string | null;
  actaEntregaItem: ActaItem & {
    actaEntrega: { id: string; numeroActa: string };
  };
};

// ── Inventario de bodega (response de GET /bodegas/:id/inventario) ──────
// Agrega los 4 tipos de inventario asignados a una bodega para el card del
// detalle. consumibles/piezas vienen solo con stock > 0 según el backend.
export type InventarioBodega = {
  equipos: Array<{
    id: string;
    codigo: string;
    nombre: string;
    categoria: string;
    estado: string;
    marca: string | null;
    modelo: string | null;
  }>;
  unidadesHerramienta: Array<{
    id: string;
    codigoInterno: string;
    estado: string;
    tipo: { id: string; nombre: string; categoria: string };
  }>;
  consumibles: Array<{
    id: string;
    codigo: string;
    nombre: string;
    categoria: string;
    unidad: string;
    stock: number;
  }>;
  piezasAndamio: Array<{
    id: string;
    nombre: string;
    stock: number;
  }>;
};

export type RecepcionListItem = {
  id: string;
  numeroActa: string;
  numeroActaFisico: string | null;
  fechaRecepcion: string;
  horaRecepcion: string | null;
  observaciones: string | null;
  usuarioRecepcion: { id: string; nombre: string; apellido: string };
  // null cuando la devolución se registró antes de facturar (Cotización → Acta → Recepción).
  factura: {
    id: string;
    numeroFactura: string;
    clienteId: string;
    cliente: { id: string; razonSocial: string | null; nombre: string | null; apellido: string | null };
  } | null;
  cotizacion: {
    id: string;
    numeroCotizacion: string;
    clienteId: string;
    cliente: { id: string; razonSocial: string | null; nombre: string | null; apellido: string | null };
  };
  _count: { items: number };
};

export type Recepcion = RecepcionListItem & { items: RecepcionItem[] };

export type FiltrosRecepciones = Omit<FiltrosActas, 'estado'>;

// Items pendientes de devolución agrupados por acta (GET /facturas/:id/actas/items-pendientes-devolucion)
export type GrupoPendienteDevolucion = {
  actaEntregaId: string;
  numeroActa: string;
  fechaEntrega: string | null;
  items: ActaItem[];
};

// DTOs de mutaciones
// Crear acta solo selecciona ítems. Los datos de inspección (condicionSalida,
// horometroSalida, etc.) se capturan después vía useActualizarInspeccion.
// numeroActaFisico y observacionesSalida ahora van en DespacharActaDto.
export type CrearActaDto = {
  bodegaOrigenId: string;
  direccionEntrega?: string;
  notas?: string;
  horaEntrega?: string;
  periodoRentaInicio?: string;
  periodoRentaFin?: string;
  items: Array<{
    cotizacionItemId: string;
    equipoId?: string;
    herramientaUnidadId?: string;
    consumibleId?: string;
    piezaTipoId?: string;
    cantidadConsumible?: number;
    cantidadRecibida?: number;
  }>;
};

export type EditarActaDto = {
  bodegaOrigenId?: string;
  direccionEntrega?: string;
  notas?: string;
  observacionesSalida?: string;
  numeroActaFisico?: string;
  horaDespacho?: string;
  periodoRentaInicio?: string;
  periodoRentaFin?: string;
};

// Para PATCH /actas/:id/items — captura datos de inspección por línea cuando
// el bodeguero copia los valores del picking físico al sistema.
export type ActualizarInspeccionDto = {
  items: Array<{
    id: string;
    condicionSalida?: CondicionItem;
    observacionesSalida?: string;
    horometroSalida?: number;
    combustibleSalida?: string;
    estadoOperacional?: boolean;
    accesoriosCompletos?: boolean;
    limpieza?: boolean;
  }>;
};

export type DespacharActaDto = {
  estado: 'DESPACHADO';
  usuarioDespachoId: string;
  numeroActaFisico: string;
  observacionesSalida?: string;
};

export type EntregarActaDto = {
  estado: 'ENTREGADO';
  contactoReceptorId?: string;
  receptorNombre?: string;
  receptorDocumento?: string;
  receptorEmail?: string;
  horaEntrega?: string;
  enviarCorreo?: boolean;
};

export type CrearRecepcionDto = {
  numeroActaFisico?: string;
  horaRecepcion?: string;
  observaciones?: string;
  items: Array<{
    actaEntregaItemId: string;
    condicionRetorno?: CondicionItem;
    observacionesRetorno?: string;
    horometroRetorno?: number;
    combustibleRetorno?: string;
    // Solo equipos y unidades de herramienta; excluye condición, horómetro y combustible.
    perdido?: boolean;
    // Para ítems CONSUMIBLE y PIEZA de andamio (devolución parcial acumulativa) —
    // el backend ignora estos campos en equipos/herramientas (indivisibles).
    // Si se omite cantidadDevuelta, el backend devuelve la totalidad del pendiente y cierra.
    cantidadDevuelta?: number;
    cerrar?: boolean;
  }>;
};

// ─── Notas de Crédito ────────────────────────────────────────────────

export type TipoNotaCredito = 'TOTAL' | 'PARCIAL';

export type NotaCreditoListItem = {
  id: string;
  numero: string;
  tipo: TipoNotaCredito;
  motivo: string;
  total: string;
  estadoDTE: EstadoDTE;
  createdAt: string;
  factura: { id: string; numeroFactura: string };
};

export type NotaCredito = {
  id: string;
  numero: string;
  facturaId: string;
  factura: {
    id: string;
    numeroFactura: string;
    total: string;
    estado: EstadoFactura;
    tipoDTE: TipoDTE | null;
    estadoDTE: EstadoDTE;
    cliente: Cliente;
  };
  motivo: string;
  tipo: TipoNotaCredito;
  subtotal: string;
  montoIva: string;
  total: string;
  estadoDTE: EstadoDTE;
  dteId: string | null;
  dteControlNumber: string | null;
  dteRespuestaMH: DteRespuestaMH;
  createdAt: string;
  updatedAt: string;
};

export type FiltrosNotasCredito = {
  page?: number;
  limit?: number;
  facturaId?: string;
  estadoDTE?: EstadoDTE;
};

export type CrearNotaCreditoDto = {
  facturaId: string;
  motivo: string;
  tipo: TipoNotaCredito;
  // Requeridos solo cuando tipo === 'PARCIAL'. El backend valida la
  // combinacion; los enviamos como string para preservar precision Decimal.
  subtotal?: string;
  montoIva?: string;
  total?: string;
};

export type EmitirDTENotaCreditoDto = { tipoDTE: 'NC' };

// ─── Retenciones ─────────────────────────────────────────────────────

export type ComprobanteRetencionListItem = {
  id: string;
  numeroCR: string;
  porcentaje: string;
  monto: string;
  fecha: string;
  createdAt: string;
  factura: { id: string; numeroFactura: string };
  cliente: { id: string; nombre: string | null; razonSocial: string | null };
};

export type ComprobanteRetencion = {
  id: string;
  numeroCR: string;
  facturaId: string;
  factura: {
    id: string;
    numeroFactura: string;
    total: string;
    estado: EstadoFactura;
    fechaEmision: string;
    cliente: Cliente;
  };
  clienteId: string;
  cliente: Cliente;
  porcentaje: string;
  monto: string;
  fecha: string;
  notas: string | null;
  createdAt: string;
};

export type FiltrosRetenciones = {
  page?: number;
  limit?: number;
  facturaId?: string;
  clienteId?: string;
};

export type RegistrarRetencionDto = {
  facturaId: string;
  numeroCR: string;
  porcentaje: 1 | 13;
  // Decimal como string para no perder precision en la red.
  monto: string;
  // ISO datetime que satisface z.string().datetime() del backend.
  fecha: string;
  notas?: string;
};

// ─── Deposito de Garantia ─────────────────────────────────────────────

export type EstadoDeposito =
  | 'PENDIENTE'
  | 'RECIBIDO'
  | 'DEVUELTO'
  | 'RETENIDO_PARCIAL'
  | 'RETENIDO_TOTAL';

export interface DepositoGarantia {
  id: string;
  cotizacionId: string;
  monto: string;
  estado: EstadoDeposito;
  fechaRecibido: string | null;
  fechaDevuelto: string | null;
  montoRetenido: string | null;
  razonRetencion: string | null;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Rama 17: Ajustes (usuarios + configuracion + reportes) ─────────

// RolUsuario se duplica respecto a User.rol (línea ~25) intencionalmente:
// la forma de User llega del login y no debería cambiar de shape; este alias
// nombrado se usa en los formularios y filtros de /ajustes para escribir
// menos uniones literales por todo el módulo.
export type RolUsuario = 'ADMIN' | 'GERENTE' | 'OPERADOR' | 'LOGISTICA' | 'VISUALIZADOR';

export type Usuario = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  rol: RolUsuario;
  activo: boolean;
  mfaActivo: boolean;
  ultimoAcceso: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CrearUsuarioDto = {
  nombre: string;
  apellido: string;
  email: string;
  // Opcional cuando enviarSetupLink === true; obligatoria si no.
  contrasena?: string;
  rol: RolUsuario;
  // Si true, el backend ignora contrasena, genera un token de 1 uso y envia
  // un link al email del usuario para que la establezca el mismo.
  enviarSetupLink?: boolean;
};

export type ActualizarUsuarioDto = {
  nombre: string;
  apellido: string;
  email: string;
  rol: RolUsuario;
  // contrasena opcional: si no se envía, el backend conserva el hash existente.
  contrasena?: string;
};

export type FiltrosUsuarios = {
  page?: number;
  limit?: number;
  busqueda?: string;
  rol?: RolUsuario;
};

export type ConfiguracionEmpresa = {
  nombreEmpresa: string;
  nit: string | null;
  ncr: string | null;
  direccion: string | null;
  telefono: string | null;
  email: string | null;
  telefonoCotizaciones: string | null;
  emailCotizaciones: string | null;
  logoUrl: string | null;
  sitioWeb: string | null;
  chequesANombreDe: string | null;
  prefijoCotizacion: string;
  prefijoFactura: string;
  prefijoActa: string;
  emailRemitente: string | null;
  nombreRemitente: string | null;
  emailCopiaInterna: string | null;
  // El backend serializa porcentajeIvaDefault como string Decimal —
  // convertir con Number(...) o new Decimal(...) antes de operar.
  porcentajeIvaDefault: string;
  // Defaults de FEX (fase 2) para precargar el card de datos de exportación —
  // ahorran reingresar el mismo recinto/régimen en cada factura de exportación.
  recintoFiscalDefault?: string | null;
  regimenExportacionDefault?: string | null;
  consecutivos: Record<TipoConsecutivo, EstadoConsecutivo>;
  updatedAt: string;
};

export type TipoConsecutivo = 'cotizacion' | 'factura' | 'acta';

// bloqueado = ya se fijó o ya hay documentos emitidos de ese tipo (el backend lo decide).
export type EstadoConsecutivo = {
  inicial: number | null;
  bloqueado: boolean;
};

export type ConfiguracionPublica = {
  nombreEmpresa: string | null;
  logoUrl: string | null;
};

// DTO de actualización: todos los campos son opcionales excepto nombreEmpresa.
// El backend hace upsert, así que un PUT parcial está permitido.
export type ActualizarConfiguracionDto = {
  nombreEmpresa: string;
  nit?: string;
  ncr?: string;
  direccion?: string;
  telefono?: string;
  email?: string;
  telefonoCotizaciones?: string;
  emailCotizaciones?: string;
  logoUrl?: string;
  sitioWeb?: string;
  chequesANombreDe?: string | null;
  prefijoCotizacion?: string;
  prefijoFactura?: string;
  prefijoActa?: string;
  emailRemitente?: string;
  nombreRemitente?: string;
  emailCopiaInterna?: string;
  // porcentajeIvaDefault va como number en el DTO (el backend lo convierte a Decimal).
  porcentajeIvaDefault?: number;
  // Defaults de FEX (fase 2) — validados contra CAT-027/CAT-028 en el backend.
  recintoFiscalDefault?: string;
  regimenExportacionDefault?: string;
};

export type ConfiguracionReportes = {
  reporteSemanalActivo: boolean;
  reporteSemanalEmails: string[];
  reporteMensualActivo: boolean;
  // Día del mes 1-28 (el backend rechaza 29-31 porque no existen en todos los meses).
  reporteMensualDia: number;
  reporteMensualEmails: string[];
  formatoProgramado: 'pdf' | 'excel' | 'ambos';
  updatedAt: string;
};

export type ActualizarConfigReportesDto = Partial<ConfiguracionReportes>;

// ─── Rama 18: Perfil y Auditlog ─────────────────────────────────────

// Perfil reusa el tipo Usuario por conveniencia, pero el backend devuelve solo 7 campos
// (id, nombre, apellido, email, rol, mfaActivo, ultimoAcceso) — los 3 faltantes
// (activo, createdAt, updatedAt) son undefined en runtime; no usarlos en componentes de perfil.
export type Perfil = Usuario;

export type ActualizarPerfilDto = {
  nombre: string;
  apellido: string;
};

export type CambiarContrasenaDto = {
  passwordActual: string;
  passwordNuevo: string;
};

export type ConfigurarMfaResponse = {
  // URI otpauth:// completo, incluye secret + issuer + image. El frontend lo
  // pasa directo a <QRCodeSVG /> y extrae el secret para mostrarlo en modo manual.
  otpauthUri: string;
};

export type TotpDto = {
  // 6 dígitos exactos — el backend rechaza otra cosa con 400.
  totpCode: string;
};

export type AuditLog = {
  id: string;
  usuarioId: string | null;
  // null si el usuario fue eliminado después del evento.
  usuario: { nombre: string; apellido: string; email: string } | null;
  entidad: string;
  entidadId: string;
  accion: string;
  camposAntes: Record<string, unknown> | null;
  camposDespues: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
};

// Nombres del parámetro coinciden con el backend (NO `fechaDesde`/`fechaHasta`).
export type FiltrosAuditLog = {
  page?: number;
  limit?: number;
  entidad?: string;
  entidadId?: string;
  usuarioId?: string;
  accion?: string;
  desde?: string;
  hasta?: string;
};

// ─── FSE: compras a sujetos excluidos ─────────────────────────────────
export type TipoItemFse = 'BIENES' | 'SERVICIOS';
export type TipoPersonaProveedor = 'NATURAL' | 'JURIDICA';

export type FseItem = {
  id: string;
  tipoItem: TipoItemFse;
  descripcion: string;
  cantidad: number;
  precioUnitario: string;
  subtotal: string;
  orden: number;
};

export type FseListItem = {
  id: string;
  numeroFse: string;
  fechaEmision: string;
  estadoDTE: EstadoDTE;
  totalCompra: string;
  reteRenta: string;
  totalPagar: string;
  proveedor: { id: string; nombre: string };
  _count: { items: number };
};

export type Fse = {
  id: string;
  numeroFse: string;
  proveedorId: string;
  proveedor: Proveedor;
  fechaEmision: string;
  condicionPago: 'CONTADO' | 'CREDITO';
  subtotalBienes: string;
  subtotalServicios: string;
  totalCompra: string;
  reteRenta: string;
  totalPagar: string;
  exonerarReteRenta: boolean;
  motivoExoneracion: string | null;
  estadoDTE: EstadoDTE;
  dteId: string | null;
  dteControlNumber: string | null;
  dteRespuestaMH: DteRespuestaMH;
  notas: string | null;
  creadoPor: { id: string; nombre: string; apellido: string };
  items: FseItem[];
  createdAt: string;
  updatedAt: string;
};

export type CrearFseItemDto = { tipoItem: TipoItemFse; descripcion: string; cantidad: number; precioUnitario: number };
export type CrearFseDto = {
  proveedorId: string;
  condicionPago: 'CONTADO' | 'CREDITO';
  exonerarReteRenta: boolean;
  motivoExoneracion?: string;
  notas?: string;
  items: CrearFseItemDto[];
};

export type PlantillaFse = { id: string; proveedorId: string; descripcion: string; tipoItem: TipoItemFse; precioUnitario: string | null; createdAt: string };

export type CrearPlantillaFseDto = { descripcion: string; tipoItem: TipoItemFse; precioUnitario?: number };

// El backend (filtrosFseSchema) no acepta `search` — solo estos filtros.
export type FiltrosFse = {
  page?: number;
  limit?: number;
  proveedorId?: string;
  estadoDTE?: EstadoDTE;
  fechaDesde?: string;
  fechaHasta?: string;
};

// ─── Proveedores (E3) ────────────────────────────────────────────────

export type Proveedor = {
  id: string;
  nombre: string;
  nrc?: string | null;
  nit?: string | null;
  contacto?: string | null;
  telefono?: string | null;
  email?: string | null;
  notas?: string | null;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
  // Campos fiscales agregados para FSE (compras a sujetos excluidos) — el backend
  // los usa para armar el DTE de sujeto excluido y calcular la retención de renta.
  tipoDocumento?: TipoDocumentoCliente | null;
  numeroDocumento?: string | null;
  tipoPersona?: TipoPersonaProveedor | null;
  actividadEconomica?: string | null;
  departamento?: string | null;
  municipio?: string | null;
  distrito?: string | null;
  complemento?: string | null;
  giroPredominante?: TipoItemFse | null;
  // Solo viene en el detalle (GET /proveedores/:id) — el backend calcula
  // elegibilidad FSE y el acumulado de compras de los últimos 12 meses.
  elegibilidadFse?: { elegible: boolean; motivo: string | null };
  acumuladoFse12m?: string;
};

export type CrearProveedorDto = {
  nombre: string;
  nrc?: string;
  nit?: string;
  contacto?: string;
  telefono?: string;
  email?: string;
  notas?: string;
  // Datos fiscales opcionales para FSE (compras a sujetos excluidos) — espejo
  // de crearProveedorFields en el backend. Se reutiliza el mismo DTO para
  // crear y editar (useEditarProveedor manda el mismo shape en el PUT).
  tipoDocumento?: TipoDocumentoCliente;
  numeroDocumento?: string;
  tipoPersona?: TipoPersonaProveedor;
  actividadEconomica?: string;
  departamento?: string;
  municipio?: string;
  distrito?: string;
  complemento?: string;
  giroPredominante?: TipoItemFse;
};

export type DatosCompraDto = {
  valorUnitarioCompra: number;
  numeroFacturaCompra?: string;
  proveedorId?: string;
  fechaCompra?: string;
  numeroActaInterna?: string;
  notas?: string;
};

export type FiltrosProveedores = {
  page?: number;
  limit?: number;
  search?: string;
  activo?: boolean;
};

// ─── Ingresos de Inventario (E3) ─────────────────────────────────────
// El backend incluye equipo, herramientaUnidad y consumible como destino.
// registradoPor incluye apellido además del nombre.

export type IngresoInventarioItem = {
  id: string;
  valorUnitarioCompra: string; // Decimal string
  cantidad: number;
  equipoId?: string | null;
  herramientaUnidadId?: string | null;
  consumibleId?: string | null;
  equipo?: { id: string; codigo: string; nombre: string } | null;
  herramientaUnidad?: { id: string; codigoInterno: string } | null;
  consumible?: { id: string; codigo: string; nombre: string } | null;
};

export type IngresoInventario = {
  id: string;
  numeroFacturaCompra?: string | null;
  proveedorId?: string | null;
  proveedor?: Pick<Proveedor, 'id' | 'nombre'> | null;
  fechaCompra?: string | null;
  numeroActaInterna?: string | null;
  notas?: string | null;
  registradoPorId?: string | null;
  registradoPor?: { id: string; nombre: string; apellido: string } | null;
  createdAt: string;
  items?: IngresoInventarioItem[];
};

// ─── Reporte de Inventario (E4) ──────────────────────────────────────────────
// EstadoResumen agrupa los conteos por estado para equipos y herramientas.
// pctRentado viene calculado por el backend para evitar división por cero
// cuando total === 0 (devuelve 0 en ese caso).
export type EstadoResumen = {
  total: number;
  disponibles: number;
  rentadas: number;
  mantenimiento: number;
  usoInterno: number;
  pctRentado: number;
};

export type FiltrosReporteInventario = {
  clienteId?: string;
  bodegaId?: string;
  categoriaId?: string;
  proyectoId?: string;
};

// ─── Ajuste de renta y excedentes ───────────────────────────────────

export type RutaAjuste = 'SIN_FACTURA' | 'SIN_DTE' | 'REEMISION' | 'NOTA_CREDITO';
export type RutaPreview = 'SIN_FACTURA' | 'SIN_DTE' | 'REEMISION_O_NOTA_CREDITO' | 'NOTA_CREDITO';
export type EstadoFiscalAjuste = 'COMPLETADO' | 'PENDIENTE_EMISION';
export type DestinoExcedente = 'DEVOLUCION' | 'SALDO_A_FAVOR';
export type EstadoDevolucion = 'PENDIENTE' | 'REALIZADA';
export type TipoMovimientoSaldo = 'ABONO' | 'CONSUMO';

export type ItemAjusteInput = {
  id: string;
  cantidadUnidades: number;
  cantidadDias: number;
  periodo: PeriodoItem;
  periodoCustomLabel?: string | null;
  tarifaAplicada: string;
};

export type AjusteInput = {
  motivo: string;
  // null solo si no queda equipo en renta.
  periodoRentaInicio: string | null;
  periodoRentaFin: string | null;
  items: ItemAjusteInput[];
  itemsEliminados?: string[];
  itemsAgregados?: AgregarItemDto[];
  destinoExcedente?: DestinoExcedente;
};

export type ItemSnapshot = {
  // null + clave solo en la preview, para ítems agregados que aún no existen.
  id: string | null;
  clave?: string;
  descripcion: string;
  cantidadUnidades: number;
  cantidadDias: number;
  periodo: PeriodoItem;
  periodoCustomLabel: string | null;
  tarifaAplicada: string;
  tarifaCustom: string | null;
  esTarifaCustom: boolean;
  subtotal: string;
};

export type PreviewAjuste = {
  ruta: RutaPreview;
  subtotalNuevo: string;
  montoIvaNuevo: string;
  totalAnterior: string;
  totalNuevo: string;
  diferencia: string;
  excedenteEstimado: string | null;
  advertencias: string[];
  itemsNuevos: ItemSnapshot[];
  dte: { tipoDTE: TipoDTE; controlNumber: string | null } | null;
};

export type AjusteCotizacion = {
  id: string;
  numero: string;
  cotizacionId: string;
  facturaId: string | null;
  usuarioId: string;
  motivo: string;
  ruta: RutaAjuste;
  estadoFiscal: EstadoFiscalAjuste;
  totalAnterior: string;
  totalNuevo: string;
  diferencia: string;
  periodoRentaInicioAnterior: string | null;
  periodoRentaFinAnterior: string | null;
  periodoRentaInicioNuevo: string | null;
  periodoRentaFinNuevo: string | null;
  itemsAnteriores: ItemSnapshot[];
  itemsNuevos: ItemSnapshot[];
  dteIdAnulado: string | null;
  dteControlNumberAnulado: string | null;
  notaCreditoId: string | null;
  excedente: string | null;
  destinoExcedente: DestinoExcedente | null;
  mensajeMH: string | null;
  createdAt: string;
  // Solo presentes en los listados (include del servicio)
  usuario?: { nombre: string };
  notaCredito?: { id: string; numero: string; estadoDTE: EstadoDTE } | null;
  factura?: { estadoDTE: EstadoDTE } | null;
};

export type ResultadoAjuste = {
  ajuste: AjusteCotizacion;
  rutaEfectiva: RutaAjuste;
  estadoFiscal: EstadoFiscalAjuste;
  mensajeMH: string | null;
  errorEmision: string | null;
};

export type DevolucionCliente = {
  id: string;
  clienteId: string;
  facturaId: string;
  ajusteId: string;
  monto: string;
  estado: EstadoDevolucion;
  metodoPago: MetodoPago | null;
  referencia: string | null;
  fechaRealizada: string | null;
  notas: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MovimientoSaldoCliente = {
  id: string;
  clienteId: string;
  tipo: TipoMovimientoSaldo;
  monto: string;
  facturaOrigenId: string | null;
  ajusteId: string | null;
  pagoId: string | null;
  createdAt: string;
};

export type SaldoFavor = {
  saldo: string;
  movimientos: MovimientoSaldoCliente[];
};

export type FiltrosDevoluciones = {
  clienteId?: string;
  estado?: EstadoDevolucion;
  page?: number;
  limit?: number;
};

export type RealizarDevolucionDto = {
  metodoPago: Exclude<MetodoPago, 'ANTICIPO' | 'SALDO_A_FAVOR'>;
  referencia?: string;
  fechaRealizada: string;
  notas?: string;
};

// ─── Pérdidas de inventario ──────────────────────────────────────────

export type EstadoFacturacionPerdida = 'PENDIENTE' | 'NO_SE_COBRA' | 'EN_COTIZACION' | 'FACTURADA';

export type PerdidaInventario = {
  id: string;
  createdAt: string;
  usuarioId: string;
  actaEntregaItemId: string;
  actaRecepcionId: string;
  cotizacionOrigenId: string;
  clienteId: string;
  equipoId: string | null;
  herramientaUnidadId: string | null;
  piezaTipoId: string | null;
  cantidad: number;
  cotizacionVentaItemId: string | null;
  noSeCobra: boolean;
  motivoNoCobro: string | null;
  noCobroPorId: string | null;
  noCobroFecha: string | null;
  equipo: { id: string; nombre: string; codigo: string } | null;
  herramientaUnidad: { id: string; codigoInterno: string; herramientaTipo: { nombre: string } } | null;
  piezaTipo: { id: string; nombre: string } | null;
  actaEntregaItem: { id: string; actaEntrega: { numeroActa: string } };
  noCobroPor: { id: string; nombre: string } | null;
  cotizacionVentaItem: {
    id: string;
    cotizacion: {
      id: string;
      numeroCotizacion: string;
      estado: EstadoCotizacion;
      factura: { id: string; numeroFactura: string; estado: EstadoFactura } | null;
    };
  } | null;
};

export type PerdidaConEstado = PerdidaInventario & { estadoFacturacion: EstadoFacturacionPerdida };

// Pérdida vigente de un equipo o unidad, tal como la devuelven sus endpoints de detalle.
export type PerdidaActual = PerdidaConEstado & { clienteNombre: string; fecha: string };
