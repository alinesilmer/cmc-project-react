import { getJSON, patchJSON, postJSON, putJSON } from "@/app/shared/lib/http";
import type {
  Secretaria,
  SecretariaCambio,
  SecretariaConClave,
  SecretariaNueva,
  SecretariasMedico,
} from "./secretarias.types";

const BASE = "/api/secretarias";

/** GET /api/secretarias — las de un médico; el propio si no se indica (el personal con `medico:leer` puede pedir otro). */
export const getSecretarias = (medicoId?: number | string): Promise<SecretariasMedico> =>
  getJSON<SecretariasMedico>(`${BASE}/`, medicoId == null ? undefined : { medico_id: medicoId });

/** POST /api/secretarias */
export const crearSecretaria = (cuerpo: SecretariaNueva): Promise<SecretariaConClave> =>
  postJSON<SecretariaConClave>(`${BASE}/`, cuerpo);

/** PUT /api/secretarias/{id} — nombre y permisos; cambiar los permisos le cierra la sesión. */
export const actualizarSecretaria = (id: number, cambio: SecretariaCambio): Promise<Secretaria> =>
  putJSON<Secretaria>(`${BASE}/${id}`, cambio);

/** PATCH /api/secretarias/{id}/estado — dar de baja le corta la sesión en el momento. */
export const cambiarEstadoSecretaria = (id: number, activa: boolean): Promise<Secretaria> =>
  patchJSON<Secretaria>(`${BASE}/${id}/estado`, { activa });

/** POST /api/secretarias/{id}/renovar-password — nueva provisoria; cierra todas sus sesiones. */
export const renovarClaveSecretaria = (id: number): Promise<SecretariaConClave> =>
  postJSON<SecretariaConClave>(`${BASE}/${id}/renovar-password`);
