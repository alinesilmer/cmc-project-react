import type { EstadoPrestacion, Tipo, TipoPrestador } from "./types";

export const ESTADO_LABEL: Record<EstadoPrestacion, string> = {
  A: "Abierto",
  C: "Cerrado",
  X: "Anulado",
  L: "Legacy",
};

// Siglas de las tablas de prestaciones (columnas TP y TIPO); el nombre completo va en el `title`.
export const TIPO_PRESTADOR_ABREV: Record<NonNullable<TipoPrestador>, string> = {
  Medico: "M",
  Ayudante: "A",
  Pediatra: "PE",
  Gastos: "C", // línea de la clínica (el sanatorio cobra los gastos)
};

export const TIPO_ABREV: Record<Tipo, string> = {
  Consulta: "C",
  "Honorarios individuales": "HI",
  Practica: "P",
  Sanatorio: "S",
};

export const TIPO_LABEL: Record<Tipo, string> = {
  "Consulta": "Consulta",
  "Practica": "Práctica",
  "Honorarios individuales": "Honorarios individuales",
  "Sanatorio": "Sanatorio",
};

export const CODIGOS_BLOQUEADOS = ["5000", "6000"];

/** O.S. que llevan «Fecha de prescripción», obligatoria (OSSEG 426 y OSSEG Complementaria 271).
 *  Misma lista que `OBRAS_CON_FECHA_PRESCRIPCION` en la API. */
const OBRAS_CON_FECHA_PRESCRIPCION = new Set([426, 271]);

export const usaFechaPrescripcion = (codObra: string | number | null | undefined): boolean =>
  OBRAS_CON_FECHA_PRESCRIPCION.has(Number(codObra));

/** IOSCOR: esta O.S. y las que la tienen como principal. En ellas la carga no pide clínica, autorización,
 *  coseguro ni tipo de cálculo, y los ayudantes se cargan aparte. */
export const OBRA_SOCIAL_IOSCOR = 304;

export const FACTURACION_ULTIMA_OS_KEY = "facturacion:ultimaOS";
export const FACTURACION_AUTORIZACION_POR_INTEGRANTE_KEY = "facturacion:autorizacionPorIntegrante";
