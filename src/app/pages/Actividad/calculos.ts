import { fechaAISO, hoyISO, parseFechaLocal } from "@/app/shared/lib/fechas";
import type { CargaPorUsuario, CierresPorUsuario } from "@/app/pages/facturacion/types";

import type { FiltrosActividad, Movimiento, Persona, TipoMovimiento } from "./actividad.types";

export const HORAS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

export const ETIQUETA: Record<TipoMovimiento, string> = { carga: "Carga", cierre: "Factura" };
export const VERBO: Record<TipoMovimiento, string> = { carga: "Cargó una prestación", cierre: "Cerró una factura" };

/** El día `YYYY-MM-DD` de un movimiento, leído del texto sin pasar por UTC. */
export const diaDe = (m: Movimiento): string => m.fecha.slice(0, 10);

export const horaDe = (m: Movimiento): number => Number(m.fecha.slice(11, 13));

export const minutosDe = (m: Movimiento): string => m.fecha.slice(11, 16);

export const nombreDe = (m: Pick<Movimiento, "usuario" | "nombre">): string => m.nombre?.trim() || m.usuario;

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase() || "?";
}

/** Los movimientos de la persona buscada y del tipo elegido. */
export function filtrarMovimientos(movs: Movimiento[], q: string, tipo: FiltrosActividad["tipo"]): Movimiento[] {
  const buscado = q.trim().toLowerCase();
  return movs.filter((m) => {
    if (tipo !== "todos" && m.tipo !== tipo) return false;
    return !buscado || `${nombreDe(m)} ${m.usuario}`.toLowerCase().includes(buscado);
  });
}

/** Une los totales de cargas y de cierres por usuario; el más activo primero. */
export function unirPersonas(cargas: CargaPorUsuario[], cierres: CierresPorUsuario[], q: string): Persona[] {
  const porUsuario = new Map<string, Persona>();
  const de = (usuario: string, nombre?: string | null): Persona => {
    let p = porUsuario.get(usuario);
    if (!p) {
      p = { usuario, nombre: nombre?.trim() || usuario, cargas: 0, importeCargas: 0, cierres: 0, importeCierres: 0 };
      porUsuario.set(usuario, p);
    }
    return p;
  };
  for (const c of cargas) {
    const p = de(c.usuario, c.nombre);
    p.cargas = c.cantidad_prestaciones;
    p.importeCargas = Number(c.importe_total);
  }
  for (const c of cierres) {
    const p = de(c.usuario, c.nombre);
    p.cierres = c.cantidad_facturas;
    p.importeCierres = Number(c.importe_total);
  }
  const buscado = q.trim().toLowerCase();
  return [...porUsuario.values()]
    .filter((p) => !buscado || `${p.nombre} ${p.usuario}`.toLowerCase().includes(buscado))
    .sort((a, b) => b.cargas + b.cierres - (a.cargas + a.cierres));
}

export const totalDe = (p: Persona): number => p.cargas + p.cierres;

export const porTipo = (movs: Movimiento[]): Record<TipoMovimiento, number> => ({
  carga: movs.filter((m) => m.tipo === "carga").length,
  cierre: movs.filter((m) => m.tipo === "cierre").length,
});

export const porHora = (movs: Movimiento[]): number[] =>
  HORAS.map((h) => movs.filter((m) => horaDe(m) === h).length);

/** Nivel 0–4 de una celda del mapa de horas, según el máximo. */
export const nivel = (n: number, max: number): number => (n <= 0 ? 0 : Math.max(1, Math.ceil((n / max) * 4)));

/** Agrupa por día, el más reciente primero. */
export function agruparPorDia(movs: Movimiento[]): { dia: string; items: Movimiento[] }[] {
  const grupos = new Map<string, Movimiento[]>();
  for (const m of movs) {
    const lista = grupos.get(diaDe(m));
    if (lista) lista.push(m);
    else grupos.set(diaDe(m), [m]);
  }
  return [...grupos.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([dia, items]) => ({ dia, items: items.sort((a, b) => (a.fecha < b.fecha ? 1 : -1)) }));
}

/** «Hoy», «Ayer» o «lun, 16 nov». */
export function rotuloDia(dia: string): string {
  if (dia === hoyISO()) return "Hoy";
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  if (dia === fechaAISO(ayer)) return "Ayer";
  return parseFechaLocal(dia)?.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" }) ?? dia;
}

/** La hora de la última carga: los cierres sólo guardan fecha. */
export const ultimaHora = (movs: Movimiento[]): string | undefined =>
  movs.filter((m) => m.tipo === "carga").map(minutosDe).sort().pop();
