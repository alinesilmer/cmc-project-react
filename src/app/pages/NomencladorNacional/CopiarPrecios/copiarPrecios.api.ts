import { postJSON } from "@/app/shared/lib/http";
import { TIMEOUT_CARGA_LARGA_MS } from "../nomenclador.api";

export type PasoCopia = "galenos" | "codigos" | "valores";

export const TITULO_PASO: Record<PasoCopia, string> = {
  galenos: "Galenos",
  codigos: "Códigos y su configuración",
  valores: "Valores",
};

export interface CopiarOSPayload {
  origen_obra_social_nro: number;
  destino_obra_social_nro: number;
  valores: boolean;
  nomencladores: boolean;
  vigencia_modo: "origen" | "nueva";
  vigencia: string | null;
  habilitar_documentacion: boolean;
}

export interface CambioCopia {
  campo: string;
  origen: string;
  destino: string;
}

export interface ConflictoCopia {
  clave: string;
  codigo: string;
  descripcion: string | null;
  cambios: CambioCopia[];
  /** Con bloqueo no se puede sobrescribir. */
  bloqueo: string | null;
  aviso: string | null;
  /** Si «Sobrescribir» lo marca solo (false: el origen está en $0 y el destino no). */
  sugerido: boolean;
}

export interface OmitidoCopia {
  motivo: string;
  cantidad: number;
  codigos: string[];
}

export interface BloqueCopia {
  paso: PasoCopia;
  nuevos: number;
  iguales: number;
  /** Códigos que toman la configuración del origen (no se eligen). */
  actualizan: number;
  conflictos: ConflictoCopia[];
  omitidos: OmitidoCopia[];
}

export interface CopiarOSPrevia {
  origen_nombre: string;
  destino_nombre: string;
  bloques: BloqueCopia[];
  avisos: string[];
  documentacion: {
    origen_habilitada: boolean;
    destino_habilitada: boolean;
    codigos_origen: number;
    codigos_destino_marcados: number;
  };
}

export interface PasoResultadoCopia {
  paso: PasoCopia;
  estado: "ok" | "parcial" | "omitido" | "error";
  creados: number;
  actualizados: number;
  salteados: number;
  iguales: number;
  omitidos: OmitidoCopia[];
  error: string | null;
}

export interface CopiarOSResultado {
  pasos: PasoResultadoCopia[];
  avisos: string[];
  documentacion_habilitada: boolean;
}

/** Qué pasaría (no escribe). */
export const previsualizarCopia = (payload: CopiarOSPayload): Promise<CopiarOSPrevia> =>
  postJSON<CopiarOSPrevia>("/api/valores_nm/copiar_os/previsualizar", payload, {
    timeout: TIMEOUT_CARGA_LARGA_MS,
  });

/** Copia. Solo pisa los conflictos cuya `clave` va en `sobrescribir`. */
export const aplicarCopia = (
  payload: CopiarOSPayload & { sobrescribir: string[] },
): Promise<CopiarOSResultado> =>
  postJSON<CopiarOSResultado>("/api/valores_nm/copiar_os/aplicar", payload, {
    timeout: TIMEOUT_CARGA_LARGA_MS,
  });
