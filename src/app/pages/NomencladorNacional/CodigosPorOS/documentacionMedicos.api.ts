// A quién se le pide la documentación digital de cada código en cada obra social.
import { getJSON } from "@/app/shared/lib/http";
import type { AlcanceDocumentacion } from "../nomenclador.types";

/** Médico elegido en pantalla. `nombre` null: se pegó el número y todavía no se guardó. */
export type MedicoDeLista = { nro_socio: number; nombre: string | null };

export type ConfigDocumentacion = { alcance: AlcanceDocumentacion; medicos: MedicoDeLista[] };

export const CONFIG_INICIAL: ConfigDocumentacion = { alcance: "todos", medicos: [] };

/** Con «solo» o «excepto» hace falta al menos un médico. */
export const configCompleta = (c: ConfigDocumentacion) => c.alcance === "todos" || c.medicos.length > 0;

export const numerosDe = (c: ConfigDocumentacion) => (c.alcance === "todos" ? [] : c.medicos.map((m) => m.nro_socio));

export interface DocumentacionCodigo {
  requiere_documentacion: boolean;
  alcance: AlcanceDocumentacion;
  medicos: { nro_socio: number; nombre: string | null; matricula: number | null; desde: string }[];
}

export interface CodigoDelSocio {
  obra_social_nro: number;
  obra_social_nombre: string;
  documentacion_digital: boolean;
  nomenclador_id: number;
  codigo: string;
  descripcion: string | null;
  alcance: AlcanceDocumentacion;
  desde: string;
}

export const getDocumentacionCodigo = (os: number, nomencladorId: number) =>
  getJSON<DocumentacionCodigo>(`/api/codigos_os/${os}/${nomencladorId}/documentacion`);

export const getCodigosDelSocio = (nroSocio: number) =>
  getJSON<CodigoDelSocio[]>(`/api/codigos_os/documentacion/socios/${nroSocio}`);

/** El texto corto de la columna «Doc. digital». */
export function resumenAlcance(alcance: AlcanceDocumentacion, medicos: number): string {
  if (alcance === "todos") return "Todos";
  const n = `${medicos} médico${medicos === 1 ? "" : "s"}`;
  return alcance === "solo" ? `Solo ${n}` : `Todos excepto ${medicos}`;
}
