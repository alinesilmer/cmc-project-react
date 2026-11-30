import type { Money } from "@/app/pages/facturacion/types";

export type TipoMovimiento = "carga" | "cierre";

/** Un movimiento del personal, como lo devuelve `/registro/actividad`. */
export interface Movimiento {
  tipo: TipoMovimiento;
  usuario: string;
  nombre?: string | null;
  /** Fecha y hora sin zona: se lee tal cual, nunca pasando por UTC. */
  fecha: string;
  cod_obra: string;
  periodo: string;
  referencia: string;
  importe: Money;
}

/** Lo que cada persona del Colegio hizo en el rango elegido. */
export interface Persona {
  usuario: string;
  nombre: string;
  cargas: number;
  importeCargas: number;
  cierres: number;
  importeCierres: number;
}

export interface Rango {
  desde: string;
  hasta: string;
}

export interface FiltrosActividad {
  q: string;
  /** Qué movimientos se ven: todos, sólo cargas o sólo facturas. */
  tipo: "todos" | TipoMovimiento;
  /** Atajo elegido (1, 7, 30, 90) o `null` si se escribieron las fechas. */
  dias: number | null;
  desde: string;
  hasta: string;
}
