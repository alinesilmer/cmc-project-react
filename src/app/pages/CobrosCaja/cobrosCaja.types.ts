import type { CondicionIva, MedioPago, TipoFactura } from "@/app/pages/Deducciones/types";

type EstadoCobroCaja = "vigente" | "anulado_en_parte" | "anulado";

/** Una fila del listado. `total` es lo cobrado originalmente; `total_vigente`, lo que queda sin las líneas anuladas. */
export type CobroCaja = {
  id: number;
  numero: number;
  medico_id: number;
  /** Nombre y número del socio como estaban al cobrar. */
  nro_socio: number | null;
  socio_nombre: string;
  fecha_cobro: string;
  medio_pago: MedioPago;
  condicion_iva: CondicionIva;
  tipo_factura: TipoFactura;
  // La API manda los importes como texto.
  total: string;
  total_vigente: string;
  estado: EstadoCobroCaja;
  cantidad: number;
  created_at: string;
  usuario_nombre: string | null;
};

export type CobroCajaItem = {
  id: number;
  deduccion_id: number | null;
  concepto_nro: number | null;
  concepto_nombre: string;
  mes: number | null;
  anio: number | null;
  /** Sólo si es una cuota de varias. */
  cuota_nro: number | null;
  cuotas_total: number | null;
  importe: string;
  anulada_en: string | null;
  anulada_por_nombre: string | null;
};

export type CobroCajaDetalle = CobroCaja & { items: CobroCajaItem[] };

/** `monto_total` y `monto_vigente` son de todo lo filtrado, no sólo de la página. */
export type CobrosCajaPagina = {
  total: number;
  page: number;
  size: number;
  monto_total: string;
  monto_vigente: string;
  items: CobroCaja[];
};

export type CobrosCajaFiltros = {
  page: number;
  size: number;
  medico_id?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  medio_pago?: string;
  numero?: number;
};

export const ROTULO_ESTADO: Record<EstadoCobroCaja, string> = {
  vigente: "Vigente",
  anulado_en_parte: "Anulado en parte",
  anulado: "Anulado",
};

/** «Nº 000123» */
export const nroComprobante = (numero: number) => `Nº ${String(numero).padStart(6, "0")}`;

/** «Cuota 2 de 6»; vacío si no es una cuota de varias. */
export const cuotaDe = (i: CobroCajaItem) => (i.cuota_nro && i.cuotas_total ? `Cuota ${i.cuota_nro} de ${i.cuotas_total}` : "");

export const socioDe = (c: Pick<CobroCaja, "nro_socio" | "socio_nombre">) =>
  c.nro_socio ? `${c.nro_socio} - ${c.socio_nombre}` : c.socio_nombre;
