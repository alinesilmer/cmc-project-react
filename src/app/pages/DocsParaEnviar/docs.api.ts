import { fetchPrestadoresAllPages } from "@/app/pages/AfiliadosPorObraSocialPage/api";
import { esInactivoEnPadron, pickNombre } from "@/app/pages/AfiliadosPorObraSocialPage/helpers";
import { getJSON } from "@/app/shared/lib/http";

import type { MedicoListado } from "./docs.types";

/** Nro. de socio de los médicos activos que facturaron al menos una vez en los últimos 12 meses. */
export async function listarSociosQueFacturan(): Promise<Set<number>> {
  const filas = await getJSON<Record<string, unknown>[]>("/api/medicos/all", {
    estado: "activos",
    facturan: "1",
    es_organizacion: "0",
    limit: 20000,
  });
  return new Set(filas.map((f) => Number(f.nro_socio)));
}

/** El padrón de la obra social recortado a los que facturan; el servidor ya excluye las cuentas inactivas. */
export async function listarMedicosParaEnviar(
  nroObraSocial: number,
  facturan: Set<number>,
  signal?: AbortSignal,
): Promise<MedicoListado[]> {
  const padron = await fetchPrestadoresAllPages(nroObraSocial, signal);
  return padron
    .filter((p) => !esInactivoEnPadron(p) && facturan.has(Number(p.nro_socio)))
    .map((p) => ({
      nombre: pickNombre(p),
      direccion: p.domicilio_consulta?.trim() || "—",
      telefono: p.telefono_consulta?.trim() || "—",
    }));
}
