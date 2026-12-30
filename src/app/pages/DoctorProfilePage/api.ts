
import {
  getJSON,
  postJSON,
  patchJSON,
  delJSON,
  putJSON,
  postForm,
} from "@/app/shared/lib/http";
import { compararPorNroConcepto } from "@/app/shared/lib/conceptos";

/* ===== Tipos mínimos (podés ampliar) ===== */
export type DoctorDocument = {
  id: number;
  label: string;
  pretty_label: string;
  file_name: string;
  url: string;
};

export type DoctorEspecialidad = {
  id: number; // id_colegio
  nombre?: string | null;
  n_resolucion?: string | null;
  fecha_resolucion?: string | null; // "YYYY-MM-DD"
  adjunto_id?: number | null;
  adjunto_url?: string | null;
};

/** `listado_medico.estado_cuenta`: sólo "activo" inicia sesión. */
export type EstadoCuenta = "pendiente" | "activo" | "baja";

export const ETIQUETA_ESTADO_CUENTA: Record<EstadoCuenta, string> = {
  pendiente: "Pendiente",
  activo: "Activo",
  baja: "Baja",
};

export type DoctorProfile = {
  id: number;
  nro_socio: string;
  name: string;
  matricula_prov: string;
  matricula_nac: string;
  mail_particular?: string;
  telefono_consulta?: string;
  specialty?: string;
  domicilio_consulta?: string;
  hasDebt: boolean;
  debtDetail?: { amount: number; lastInvoice?: string; since?: string };
  documents: DoctorDocument[];

  // === NUEVOS (del MedicoDetailOut) ===
  // básicos extra
  nombre_?: string | null;
  apellido?: string | null;
  sexo?: string | null;
  tipoDoc?: string | null;
  documento?: string | null;
  cuit?: string | null;
  provincia?: string | null;
  codigo_postal?: string | null;
  categoria?: string | null;
  estado_cuenta?: EstadoCuenta | null;
  /** Cuándo cambió el estado de la cuenta (UTC); con `baja` es la fecha de baja. */
  estado_cuenta_at?: string | null;
  fallecido?: boolean | null;
  motivo_baja?: string | null;
  /** Rol principal del legajo; "medico" es un socio. */
  rol?: string | null;
  fecha_nac?: string | null;

  // personales extra
  localidad?: string | null;
  domicilio_particular?: string | null;
  tele_particular?: string | null;
  celular_particular?: string | null;
  fecha_ingreso?: string | null;

  // profesionales extra
  titulo?: string | null;
  fecha_recibido?: string | null;
  fecha_matricula?: string | null;
  nro_resolucion?: string | null;
  fecha_resolucion?: string | null;

  // impositivos
  condicion_impositiva?: string | null;
  anssal?: number | null;
  vencimiento_anssal?: string | null;
  malapraxis?: string | null;
  vencimiento_malapraxis?: string | null;
  cobertura?: number | null;
  vencimiento_cobertura?: string | null;
  cbu_santander?: string | null;
  cbu_otro_banco?: string | null;
  medio_cobro?: "santander" | "otros_bancos" | "cheque" | null;
  observacion?: string | null;

  // del legajo, usados para decidir qué mostrar
  ingresar?: string | null;
  especialidades?: { especialidad_nombre?: string | null }[];
};

export type Especialidad = {
  id: string | number;
  id_colegio_espe: string | number;
  nombre: string;
};

export type Option = { id: string; label: string }; // id = nro_colegio (para conceptos) / ID (para especialidad)

//#region ===== Rutas base =====
const ESPECIALIDADES = () => `/api/especialidades/`;

const MEDICOS = (id: number | string) => `/api/medicos/${id}`;
const MEDICOS_DOCS = (id: number | string) => `/api/medicos/${id}/documentos`;
const MEDICOS_ESPEC = (id: number | string) =>
  `/api/medicos/${id}/especialidades`;

const RBAC = `/api/admin/rbac`;
const RBAC_ROLES = () => `${RBAC}/roles`;
const RBAC_PERMS = () => `${RBAC}/permissions`;
const RBAC_USER_ROLES = (uid: number | string) => `${RBAC}/users/${uid}/roles`;
const RBAC_ADD_ROLE = (uid: number | string, role: string) =>
  `${RBAC}/users/${uid}/roles/${encodeURIComponent(role)}`;
const RBAC_DEL_ROLE = (uid: number | string, role: string) =>
  `${RBAC}/users/${uid}/roles/${encodeURIComponent(role)}`;
const RBAC_OVERRIDES = (uid: number | string) =>
  `${RBAC}/users/${uid}/permissions/overrides`;
const RBAC_SET_OVERRIDE = (
  uid: number | string,
  code: string,
  allow: boolean
) =>
  `${RBAC}/users/${uid}/permissions/${encodeURIComponent(code)}?allow=${
    allow ? "true" : "false"
  }`;
const RBAC_EFFECTIVE = (uid: number | string) =>
  `${RBAC}/users/${uid}/permissions/effective`;
// #endregion

// #region  ===== Medicos =====
export async function getMedicoDetail(id: number | string) {
  return getJSON<DoctorProfile>(MEDICOS(id));
}

export const UPDATE_WHITELIST = [
  // personales
  "name",
  "nombre_",
  "apellido",
  "sexo",
  "documento",
  "cuit",
  "fecha_nac",
  "provincia",
  "localidad",
  "codigo_postal",
  "domicilio_particular",
  "tele_particular",
  "celular_particular",
  "mail_particular",
  "fecha_ingreso",
  "fallecido",
  "motivo_baja",

  // profesionales
  "nro_socio",
  "categoria",
  "titulo",
  "matricula_prov",
  "matricula_nac",
  "fecha_recibido",
  "fecha_matricula",
  "domicilio_consulta",
  "telefono_consulta",

  // impositivos
  "condicion_impositiva",
  "anssal",
  "cobertura",
  "vencimiento_anssal",
  "malapraxis",
  "vencimiento_malapraxis",
  "vencimiento_cobertura",
  "cbu_santander",
  "cbu_otro_banco",
  "medio_cobro",
  "observacion",
] as const;

export const updateMedico = (
  id: string | number,
  payload: Record<string, unknown>
) => putJSON(`/api/medicos/${id}`, payload);

export async function getMedicoDocumentos(id: number | string) {
  return getJSON<DoctorDocument[]>(MEDICOS_DOCS(id));
}

export async function getMedicoEspecialidades(id: number | string) {
  return getJSON<DoctorEspecialidad[]>(MEDICOS_ESPEC(id));
}

export const addMedicoEspecialidad = (
  medicoId: string | number,
  payload: {
    id_colegio: number;
    n_resolucion?: string | null;
    fecha_resolucion?: string | null; // "YYYY-MM-DD"
    adjunto_id?: number | null;
  }
) => postJSON(`/api/medicos/${medicoId}/especialidades`, payload); // -> 204 sin body

 // -> 204 sin bod

/** Lo que no se manda no se toca; lo que va en `null` se vacía. */
export type CambiosEspecialidad = {
  id_colegio?: number;
  n_resolucion?: string | null;
  fecha_resolucion?: string | null; // "YYYY-MM-DD"
  adjunto_id?: number | null;
};

export const updateMedicoEspecialidad = (
  medicoId: string | number,
  idColegio: string | number,
  cambios: CambiosEspecialidad
) => patchJSON(`/api/medicos/${medicoId}/especialidades/${idColegio}`, cambios); // -> 204 sin body

export const removeMedicoEspecialidad = (
  medicoId: string | number,
  idColegio: string | number
) => delJSON(`/api/medicos/${medicoId}/especialidades/${idColegio}`); // -> 204 sin body

// #endregion

// #region ===== RBAC =====
export type Role = { name: string; description?: string };
export type Permission = { code: string; description?: string };

export const listRoles = () => getJSON<Role[]>(RBAC_ROLES());
export const listPermissions = () => getJSON<Permission[]>(RBAC_PERMS());
export const getUserRoles = (uid: number | string) =>
  getJSON<{ name: string }[]>(RBAC_USER_ROLES(uid));
export const addUserRole = (uid: number | string, role: string) =>
  postJSON(RBAC_ADD_ROLE(uid, role), {});
export const delUserRole = (uid: number | string, role: string) =>
  delJSON(RBAC_DEL_ROLE(uid, role));
export const getOverrides = (uid: number | string) =>
  getJSON<{ code: string; allow: boolean }[]>(RBAC_OVERRIDES(uid));
export const setOverride = (
  uid: number | string,
  code: string,
  allow: boolean
) => postJSON(RBAC_SET_OVERRIDE(uid, code, allow), {});
export const getEffective = (uid: number | string) =>
  getJSON<{ permissions: string[] }>(RBAC_EFFECTIVE(uid));

// #endregion

// --- Subir documento (devuelve id) ---
export const uploadDocumento = async (
  medicoId: string | number,
  file: File
): Promise<number> => {
  const fd = new FormData();
  // IMPORTANTE: si tu backend espera otro nombre de campo (p.ej., "adjunto" o "archivo"), cambiá "file" por el correcto.
  fd.set("file", file);

  const data = await postForm<{ id: number }>(
    `/api/medicos/${medicoId}/documentos`,
    fd
  );

  return Number(data.id);
};

// Listar especialidades
export const getListEspecialidades = () =>
  getJSON<Especialidad[]>(ESPECIALIDADES());

// PATCH /medicos/:id/estado — fuera de "activo" la API le corta las sesiones a la persona.
export const setMedicoEstado = (
  id: string | number,
  estado_cuenta: EstadoCuenta,
  motivo_baja?: string
) => patchJSON(`/api/medicos/${id}/estado`, { estado_cuenta, motivo_baja });

export type RenovarPasswordOut = {
  medico_id: number;
  /** La única vez que sale de la API: se muestra para dictarla y no se guarda. */
  password_provisoria: string;
  /** ISO con zona. */
  vence: string;
  horas_vigencia: number;
};

// POST /medicos/:id/renovar-password — genera una contraseña provisoria que vence y corta las sesiones del socio.
export const renovarPassword = (id: string | number) =>
  postJSON<RenovarPasswordOut>(`/api/medicos/${id}/renovar-password`, {});

// DELETE /medicos/:id
export const deleteMedico = (id: string | number) =>
  delJSON(`/api/medicos/${id}`);

// GET /medicos/documentos/labels  -> string[]
export const getDocumentoLabels = () =>
  getJSON<string[]>(`/api/medicos/documentos/labels`);

// === eliminar documento ===
export const deleteMedicoDocumento = (
  medicoId: string | number,
  docId: number | string
) => delJSON(`/api/medicos/${medicoId}/documentos/${docId}`);

// === mapear/limpiar campo attach_* del listado_medico ===
// PATCH /api/medicos/:id/attach  body: { field: "attach_titulo", doc_id: 123 | null }
export const setMedicoAttach = (
  medicoId: string | number,
  attachField: string, // ej "attach_titulo"
  docId: number
) =>
  patchJSON(`/api/medicos/${medicoId}/attach`, {
    field: attachField,
    doc_id: docId,
  });

export const clearMedicoAttach = (
  medicoId: string | number,
  attachField: string
) =>
  patchJSON(`/api/medicos/${medicoId}/attach`, {
    field: attachField,
    doc_id: null,
  });

// --- ajustar: devolver el documento creado ---
export async function addMedicoDocumento(
  medicoId: string | number,
  file: File,
  label: string // guardá acá "titulo", "dni", etc. (SIN attach_)
): Promise<DoctorDocument> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("label", label);

  return postForm<DoctorDocument>(`/api/medicos/${medicoId}/documentos`, fd);
}

export type ObraSocial = {
  NRO_OBRA_SOCIAL: number;
  NOMBRE: string;
  CODIGO?: string | null;
};

export type Padron = {
  ID: number;
  NRO_SOCIO: number;
  NRO_OBRASOCIAL: number;
  CATEGORIA?: string | null;
  ESPECIALIDAD?: string | null;
  TELEFONO_CONSULTA?: string | null;
  MATRICULA_PROV?: number | null;
  MATRICULA_NAC?: number | null;
  NOMBRE?: string | null;
  MARCA?: string | null;
};

export const fetchObrasSociales = (activo: boolean = true) =>
  getJSON<ObraSocial[]>(`/api/padrones/catalogo?activo=${activo}`);

export const fetchPadrones = (nroSocio: string | number) =>
  getJSON<Padron[]>(`/api/padrones/${nroSocio}`);

export const addPadronByOS = (
  nroSocio: string | number,
  nroOS: number,
  body?: Partial<Padron>
) =>
  postJSON<Padron>(
    `/api/padrones/${nroSocio}/obras-sociales/${nroOS}`,
    body ?? {}
  );

export const removePadronByOS = (nroSocio: string | number, nroOS: number) =>
  delJSON<void>(`/api/padrones/${nroSocio}/obras-sociales/${nroOS}`);

// #region ===== Socios Descuento (Conceptos) =====

export type SocioDescuento = {
  id: number;
  medico_id: number;
  medico_nombre: string | null;
  medico_nro_socio: number | null;
  descuento_id: number;
  descuento_nombre: string | null;
  descuento_precio: number | null;
  descuento_porcentaje: number | null;
  /** Importe propio de este socio en el concepto (null = rige el del concepto). */
  porcentaje_propio: number | null;
  monto_propio: number | null;
  /** Veces que se cobra el importe fijo en cada período (1 = normal). */
  multiplicador: number;
  pagador_medico_id: number | null;
  pagador_nombre: string | null;
  pagador_nro_socio: number | null;
  fecha_alta: string | null;
  fecha_baja: string | null;
};

export type DescuentoConcept = {
  id: number;
  nombre: string;
  nro_colegio: string | null;
};

export type MedicoSearchOption = {
  id: number;
  nro_socio: number | null;
  nombre: string;
};

export const getSociosDescuento = (medicoId: string | number) =>
  getJSON<SocioDescuento[]>(`/api/deducciones/socios`, { medico_id: medicoId, activos_only: false });

export const createSocioDescuento = (payload: {
  medico_id: number;
  descuento_id: number;
  pagador_medico_id?: number | null;
  porcentaje_propio?: number | null;
  monto_propio?: number | null;
}) => postJSON<SocioDescuento>(`/api/deducciones/socios`, payload);

export const patchSocioDescuento = (
  id: number,
  payload: {
    descuento_id?: number;
    pagador_medico_id?: number | null;
    porcentaje_propio?: number | null;
    monto_propio?: number | null;
    multiplicador?: number;
  }
) => patchJSON<SocioDescuento>(`/api/deducciones/socios/${id}`, payload);

export const deleteSocioDescuento = (id: number) =>
  delJSON<void>(`/api/deducciones/socios/${id}`);

// Las filas llegan con nombres de columna distintos según el origen: se leen todos.
type ConceptoCrudo = {
  id?: number | string;
  desc_id?: number | string;
  nombre?: string;
  concepto?: string;
  name?: string;
  nro_colegio?: number | string | null;
};

type MedicoCrudo = {
  id?: number | string;
  ID?: number | string;
  nro_socio?: number | string | null;
  NRO_SOCIO?: number | string | null;
  nombre?: string;
  NOMBRE?: string;
};

export const fetchDescuentosConceptos = async (): Promise<DescuentoConcept[]> => {
  const raw = await getJSON<ConceptoCrudo[]>("/api/conceptos");
  return (raw ?? [])
    .map((d) => ({
      id: Number(d?.id ?? d?.desc_id ?? 0),
      nombre: String(d?.nombre ?? d?.concepto ?? d?.name ?? "").trim(),
      nro_colegio: d?.nro_colegio != null ? String(d.nro_colegio).trim() : null,
    }))
    .filter((d) => d.id > 0 && d.nombre.length > 0)
    // Por número de concepto (el del Colegio) ascendente; a igual número, por nombre.
    .sort((a, b) => compararPorNroConcepto(a.nro_colegio, b.nro_colegio) || a.nombre.localeCompare(b.nombre, "es"));
};

export const searchMedicosForPagador = async (query: string): Promise<MedicoSearchOption[]> => {
  const params: Record<string, unknown> = { limit: 50, skip: 0 };
  const q = query.trim();
  if (q.length >= 2) params.q = q;
  const raw = await getJSON<MedicoCrudo[]>("/api/medicos/all", params);
  return (raw ?? [])
    .map((m) => ({
      id: Number(m?.id ?? m?.ID ?? 0),
      nro_socio: m?.nro_socio != null ? Number(m.nro_socio) : m?.NRO_SOCIO != null ? Number(m.NRO_SOCIO) : null,
      nombre: String(m?.nombre ?? m?.NOMBRE ?? "").trim(),
    }))
    .filter((m) => m.id > 0 && m.nombre.length > 0)
    .slice(0, 50);
};

// #endregion
