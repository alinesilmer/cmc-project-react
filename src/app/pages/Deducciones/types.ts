import { formatMoney } from "@/app/shared/lib/utiles";
import { monthLabel } from "@/app/shared/lib/utiles";

export type DeduccionEstado =
  | "pendiente"
  | "vencida"
  | "en_pago"
  | "aplicado"
  | "eliminado";

type DeduccionOrigen = "manual" | "automatico";

export type DeduccionHistorialItem = {
  id: number;
  origen: DeduccionOrigen;
  paga_por_caja: boolean;
  estado: DeduccionEstado;
  medico_id: number;
  medico_nombre: string;
  nro_socio?: number | null;
  descuento_id: number | null;
  descuento_nombre: string;
  monto: number;
  saldo_pendiente: number;
  /** Lo ya cobrado (en pagos y en caja): monto = monto_aplicado + saldo_pendiente. */
  monto_aplicado: number;
  mes_periodo: number | null;
  anio_periodo: number | null;
  cuota_nro: number;
  cuotas_total: number | null;
  generado_en_pago_id: number | null;
  created_at: string;
  /** Cuándo se aplicó (la última vez que se descontó o se cobró en caja); null si todavía no. */
  fecha_aplicacion: string | null;
  /** Sólo en la respuesta de un cobro en caja: el comprobante que se generó. */
  comprobante_caja?: ComprobanteCajaRef | null;
};

export type ComprobanteCajaRef = { id: number; numero: number };

/** Un cobro de una deducción: lo descontado en un pago, lo cobrado en caja o lo que viene del historial del sistema anterior. */
export type DeduccionCobro = {
  id: number;
  pago_id: number | null;
  tipo: "pago" | "caja" | "historial";
  descripcion: string;
  aplicado: number;
  fecha: string | null;
  /** Sólo en los cobros en caja hechos con los datos; los anteriores vienen en null. */
  fecha_cobro?: string | null;
  medio_pago?: MedioPago | null;
  condicion_iva?: CondicionIva | null;
  tipo_factura?: TipoFactura | null;
};

export type MedioPago = "efectivo" | "transferencia" | "cheque" | "debito" | "credito";
export type CondicionIva =
  | "responsable_inscripto"
  | "responsable_monotributo"
  | "no_responsable"
  | "exento"
  | "responsable_no_inscripto"
  | "consumidor_final";
export type TipoFactura = "A" | "B";

/** Los 4 datos que se piden al pagar en caja. `fecha_cobro` va como «AAAA-MM-DD». */
export type DatosCobroCaja = {
  medio_pago: MedioPago;
  condicion_iva: CondicionIva;
  tipo_factura: TipoFactura;
  fecha_cobro: string;
};

export const MEDIOS_PAGO: Array<{ valor: MedioPago; rotulo: string }> = [
  { valor: "efectivo", rotulo: "Efectivo" },
  { valor: "transferencia", rotulo: "Transferencia" },
  { valor: "cheque", rotulo: "Cheque" },
  { valor: "debito", rotulo: "Tarjeta de débito" },
  { valor: "credito", rotulo: "Tarjeta de crédito" },
];

export const CONDICIONES_IVA: Array<{ valor: CondicionIva; rotulo: string }> = [
  { valor: "responsable_inscripto", rotulo: "Responsable inscripto" },
  { valor: "responsable_monotributo", rotulo: "Responsable monotributo" },
  { valor: "no_responsable", rotulo: "No responsable" },
  { valor: "exento", rotulo: "Exento" },
  { valor: "responsable_no_inscripto", rotulo: "Responsable no inscripto" },
  { valor: "consumidor_final", rotulo: "Consumidor final" },
];

export const rotuloMedioPago = (v: MedioPago | null | undefined) => MEDIOS_PAGO.find((m) => m.valor === v)?.rotulo ?? "";
export const rotuloCondicionIva = (v: CondicionIva | null | undefined) =>
  CONDICIONES_IVA.find((c) => c.valor === v)?.rotulo ?? "";

/** La factura que corresponde según el tipo de IVA: A para Responsable inscripto, B para el resto. */
export const facturaSugerida = (iva: CondicionIva): TipoFactura => (iva === "responsable_inscripto" ? "A" : "B");

/** Hoy como «AAAA-MM-DD» en hora local (no la UTC de `toISOString`, que de noche ya es mañana). */
export const hoyISO = () => {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};

export type DeduccionHistorialResponse = {
  total: number;
  page: number;
  size: number;
  items: DeduccionHistorialItem[];
  monto_total: number;
  /** Cantidad y monto por estado, con los filtros de médico, concepto y período. */
  conteos: Array<{ estado: string; cantidad: number; monto: number }>;
};

export type DeduccionCreatePayload = {
  medico_id: number;
  descuento_id: number;
  monto_total: number;
  mes_inicio: number;
  anio_inicio: number;
  pagador_medico_id?: number | null;
  cuotas: Array<{ paga_por_caja: boolean }>;
};

export type DeduccionRead = {
  id: number;
  medico_id: number;
  descuento_id: number | null;
  descuento_nombre: string;
  origen: DeduccionOrigen;
  estado: string;
  paga_por_caja: boolean;
  monto_total: number | null;
  monto_cuota: number | null;
  calculado_total: number;
  monto_aplicado: number;
  cuotas_total: number | null;
  cuota_nro: number;
  cuotificado: boolean | null;
  mes_aplicar: number | null;
  anio_aplicar: number | null;
  pagador_medico_id: number | null;
  generado_en_pago_id: number | null;
  created_at: string | null;
};

export type DescuentoOption = {
  id: number;
  nombre: string;
  nro_colegio?: string;
};

export type MedicoOption = {
  id: number;
  nro_socio: number | null;
  nombre: string;
};

export type Pago = {
  id: number;
  anio: number;
  mes: number;
  estado: "A" | "C";
};

export type ResumenPagoAbierto = {
  cantidad: number;
  total: number;
  conceptos: Array<{ nombre: string; nro_colegio: number | null; cantidad: number; monto: number }>;
};

export const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
export { monthLabel };

export { formatMoney };

