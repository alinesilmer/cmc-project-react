// Lo que comparten las pantallas de esta carpeta: una sola copia de cada cosa.

export const viaLabel = (v: string | null | undefined): string =>
  v === "L" ? "Laparoscópica" : v === "T" ? "Tradicional" : "";

export const estadoLabel = (estado: string | null): string => {
  switch (estado) {
    case "A": return "Abierta";
    case "C": return "Cerrada";
    case "I": return "Archivada";
    default:  return estado || "—";
  }
};

/** El período elegido a mano es anterior al activo y no admite carga (la API lo rechaza igual). */
export const periodoMuyAnterior = (
  activo: { periodo: string; periodos_atrasados?: string[] } | null | undefined,
  elegido: string | null | undefined,
): boolean =>
  !!activo && !!elegido && elegido < activo.periodo && !activo.periodos_atrasados?.includes(elegido);

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

/** "202606" → "Junio 2026". */
export const periodoLabel = (periodo: string): string => {
  const mes = Number(periodo.slice(4, 6));
  return MESES[mes - 1] ? `${MESES[mes - 1]} ${periodo.slice(0, 4)}` : periodo;
};

export const fmtFecha = (iso: string | null): string => {
  if (!iso) return "—";
  // `new Date("2026-11-01")` parsea las date-only como medianoche UTC, y al mostrarlas en hora local (AR = UTC-3) retroceden un día.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (soloFecha) return `${soloFecha[3]}/${soloFecha[2]}/${soloFecha[1]}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
};
