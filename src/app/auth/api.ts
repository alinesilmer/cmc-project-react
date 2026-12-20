import { http, httpBare } from "@/app/shared/lib/http";
import { setAccessToken } from "../auth/token";
import { forceLogout } from "./session";

/** El médico por el que opera una secretaria. */
export type ActuaPor = { id: number; nro_socio: number; nombre: string };

/** La cuenta de una secretaria; `id` y `nro_socio` del User son los de su médico. */
export type CuentaSecretaria = { id: number; usuario: string };

export type User = {
  id: number;
  nro_socio?: number | null;
  nombre: string;
  scopes: string[];
  /** Rol principal: "medico" es un socio; el resto, personal del Colegio. */
  role?: string | null;
  /** ID_COLEGIO_ESPE en orden de prioridad (principal primero). Vacía si no tiene. */
  especialidades: number[];
  es_organizacion?: number | null;
  /** Sólo en la sesión de una secretaria: el médico por el que opera. */
  actua_por?: ActuaPor | null;
  /** Sólo en la sesión de una secretaria: su cuenta (ella no tiene número de socio). */
  secretaria?: CuentaSecretaria | null;
  /** Altas nuevas nacen en true (contraseña pública `cmc1785`); las cuentas existentes siempre llegan en false y nunca ven la pantalla de cambio. */
  must_change_password: boolean;
};

/** El usuario como lo manda la API: todo opcional, porque se normaliza antes de usarlo. */
type UsuarioCrudo = {
  id?: number;
  nro_socio?: number | null;
  nombre?: string;
  scopes?: string[] | string | null;
  role?: string | null;
  ingresar?: string | null;
  INGRESAR?: string | null;
  especialidades?: number[];
  es_organizacion?: number | string | null;
  must_change_password?: boolean;
  actua_por?: ActuaPor | null;
  secretaria?: CuentaSecretaria | null;
};

function normalizeUser(raw: UsuarioCrudo | null | undefined): User {
  const scopes = raw?.scopes;
  return {
    id: Number(raw?.id),
    nro_socio: raw?.nro_socio ?? null,
    nombre: raw?.nombre ?? "",
    scopes: Array.isArray(scopes) ? scopes : scopes ? [scopes] : [],
    role: raw?.role ?? null,
    especialidades: Array.isArray(raw?.especialidades) ? raw.especialidades : [],
    es_organizacion: raw?.es_organizacion != null ? Number(raw.es_organizacion) : null,
    must_change_password: Boolean(raw?.must_change_password),
    actua_por: raw?.actua_por ?? null,
    secretaria: raw?.secretaria ?? null,
  };
}

/** Un socio entra con su número; una secretaria, con su usuario (que nunca es sólo dígitos). */
export async function login(
  identificador: string,
  password: string
): Promise<User> {
  const id = identificador.trim();
  const cuerpo = /^\d+$/.test(id)
    ? { nro_socio: Number(id), password }
    : { usuario: id.toLowerCase(), password };
  const { data } = await httpBare.post("/auth/login", cuerpo);
  setAccessToken(data.access_token);
  http.defaults.headers.common["Authorization"] = `Bearer ${data.access_token}`;
  return normalizeUser(data.user); 
}

export async function me(): Promise<User> {
  const { data } = await http.get("/auth/me");
  return normalizeUser(data.user);
}

export async function logout(): Promise<void> {
  await http.post("/auth/logout");
  setAccessToken(null);
  delete http.defaults.headers.common["Authorization"];
}

export async function changePassword(
  passwordActual: string,
  passwordNueva: string
): Promise<{ ok: boolean; relogin?: boolean }> {
  const { data } = await http.post("/auth/change-password", {
    old_password: passwordActual,
    new_password: passwordNueva,
  });
  // El backend cierra todas las sesiones del usuario al cambiar la contraseña (§7.3): hay que limpiar el estado local y mandar al login.
  if (data?.relogin) forceLogout("password_changed");
  return data as { ok: boolean; relogin?: boolean };
}
