// Lo que comparten las pantallas de esta carpeta: una sola copia de cada cosa.
import type { Periodo } from "./validaciones.types";

/** Un solo listado de períodos para varias obras sociales: mismo mes, se suman; cerrado sólo si lo está en todas. */
export function unirPeriodos(listas: Periodo[][]): Periodo[] {
  if (listas.length === 1) return listas[0];
  const porMes = new Map<number, Periodo>();
  for (const p of listas.flat()) {
    const clave = p.anio * 100 + p.mes;
    const previo = porMes.get(clave);
    porMes.set(
      clave,
      previo
        ? {
            ...previo,
            cantidad: previo.cantidad + p.cantidad,
            total: previo.total + p.total,
            cerrado: Boolean(previo.cerrado && p.cerrado),
          }
        : p,
    );
  }
  return [...porMes].sort(([a], [b]) => b - a).map(([, p]) => p);
}

export const dosDigitos = (n: number) => String(n).padStart(2, "0");

export const esFechaValida = (d: Date) => !Number.isNaN(d.getTime());

/** Las celdas de fecha de Excel llegan a medianoche UTC: se leen con los getters UTC. */
export const fechaCorta = (d: Date) =>
  `${dosDigitos(d.getUTCDate())}/${dosDigitos(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;

export const fechaISO = (d: Date) =>
  `${d.getUTCFullYear()}-${dosDigitos(d.getUTCMonth() + 1)}-${dosDigitos(d.getUTCDate())}`;
