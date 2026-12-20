export type TipoCalculo = "A" | "M";
/** Vía de realización de la práctica. "T" = tradicional (default), "L" = laparoscópica. */
export type ViaPractica = "T" | "L";
export type EstadoPrestacion = "A" | "C" | "X" | "L";
export type Tipo = "Consulta" | "Practica" | "Honorarios individuales" | "Sanatorio";

export type Money = string;

interface MedicoEspecialidad {
  id: number;
  nombre: string;
  n_resolucion?: string | null;
  fecha_resolucion?: string | null;
  adjunto_id?: number | null;
  adjunto_url?: string | null;
}

export type MedicoOption = {
  cod: string; nombre: string; matricula?: number | string; categoria?: string;
  condicion_impositiva?: string | null;
  especialidades?: MedicoEspecialidad[];
  /** true cuando el payee elegido es una clínica (organización) en vez de un médico. */
  es_organizacion?: boolean;
  localidad?: string | null;
};
export type ObraSocialOption  = { id: number; nro_obra_social: number; nombre: string };
export type NomencladorOption = {
  codigo: string;
  descripcion: string;
  categoria?: string | null;
  complejidad?: string | null;
};
export type ClinicaOption = {
  cod: number;
  nombre: string;
  documento?: string | null;
  cuit?: string | null;
  localidad?: string | null;
};

/** Un afiliado puede tener sólo nombre o sólo número (al menos uno). */
export interface AfiliadoRead {
  id: number; dni: string | null; nombre: string | null; usuario?: string; created_at?: string;
  /** Sólo al editarlo: cuántas prestaciones de facturas abiertas se corrigieron con él. */
  prestaciones_actualizadas?: number;
}

export interface PrestacionItem {
  cod_medico: string;
  /** Solo si `cod_medico` es una clínica: NRO_SOCIO del médico que ejecutó (no cobra, fija el precio por su especialidad). */
  cod_medico_ejecutor?: string | null;
  /** Afiliado elegido del padrón: gana sobre `dni_paciente` (puede no tener número). */
  afiliado_id?: number | null;
  dni_paciente?: string | null;
  /** Sólo sin afiliado ni número (ej. replicar una fila que tenía sólo el nombre). */
  nombre_paciente?: string | null;
  fecha_practica?: string | null;
  /** Obligatoria en las O.S. que la usan (`usaFechaPrescripcion`); en el resto va null. */
  fecha_prescripcion?: string | null;
  cod_clinica?: number | null;
  autorizacion?: string | null;
  cod_nomenclador: string;
  cantidad?: number;
  sesion?: number;
  tipo_calculo?: TipoCalculo;
  /** Solo tiene efecto en tipo_calculo "A" (ajusta la cotización); en "M" es informativo. */
  via?: ViaPractica | null;
  honorarios?: number | Money | null;
  gastos?: number | Money | null;
  ayudante?: number | Money | null;
  porcentaje?: number;
  /** Importe que el afiliado paga de su bolsillo; se descuenta del total. undefined/null = usar el sugerido por el Valor del código. */
  coseguro?: number | Money | null;
  grupo_equipo_id?: number | null;
  /** Rol del integrante dentro del equipo. undefined/null = comportamiento histórico (el rol se infiere del concepto en >0).
   * "ayudante" lo marca como ayudante aunque la fila quede en $0 (código sin precio o ayudantía en 0 para esa obra social). */
  rol?: "pediatra" | "ayudante" | null;
  /** Solo si el código se carga sin precio: qué conceptos cotizar al revalorizar (H honorarios, G gastos, A ayudante). */
  concepto_sin_precio?: "H" | "G" | "HG" | "A" | null;
}

export interface PrestacionesCreate {
  obra_social: string;
  /** YYYYMM opcional: permite saltar el automático (último cerrado + 1) cuando ese período no tuvo movimiento. */
  periodo?: string | null;
  prestaciones: PrestacionItem[];
}
/** Carga en un complemento: se referencia por `factura_id`, no por obra_social/periodo. */
export interface PrestacionesComplementariaCreate { factura_id: number; prestaciones: PrestacionItem[]; }
export interface GuardadoResponse  {
  ids: number[]; importe_total: Money;
  /** Período donde efectivamente se guardó — confirma el automático o el editado a mano. */
  periodo?: string;
}

export interface PeriodoActivoResponse {
  cod_obra: string; periodo: string;
  periodo_label: string;
  /** Presentes desde el cambio de complementos; defaults 1/false en el caso normal. */
  version?: number;
  es_complemento?: boolean;
  /** Períodos anteriores al activo en los que igual se puede cargar (factura reabierta o archivada). */
  periodos_atrasados?: string[];
}

/** Período de la O.S. donde ya hay prestaciones con un Nº de autorización. */
export interface AutorizacionExistente {
  periodo: string;
  version: number;
  cantidad: number;
  /** Estado de la cabecera de esa versión ("A" abierta); null si no hay cabecera. */
  estado_factura: string | null;
}

export interface PrecioResponse {
  honorarios: Money; gastos: Money; ayudante: Money;
  descripcion: string; fuente: string;
  complejidad?: string | null; nivel?: number | null;
  snapshot?: Array<Record<string, unknown>> | null;
  admitido: boolean; motivo?: string | null;
  por_presupuesto: boolean;
  /** El código exige documentación digital en esta obra social. */
  requiere_documentacion?: boolean;
  /** Máximo de ayudantes admitidos para ese código+OS. null/0 = no admite ayudantes. */
  cantidad_ayudantes?: number | null;
  via: ViaPractica;
  /** Solo se completa si via="L" y el galeno cotizado es de 7 niveles. */
  nivel_cotizado?: number | null;
  /** true → el código admite vía laparoscópica (la regla vive en la API: galeno de cirugía adulto/infantil, fuera del nivel tope). */
  admite_laparoscopia?: boolean;
  /** Coseguro sugerido desde el Valor del código — editable al cargar la prestación. */
  coseguro: Money;
  /** true → este código admite sumar un pediatra al equipo (parto/cesárea). */
  admite_pediatra?: boolean;
  /** true → esta obra social exige autorización previa para este código (override de `nm_valores.requiere_autorizacion` > default del catálogo). */
  requiere_autorizacion?: boolean;
  /** true → el código está dado de alta en la O.S. pero todavía sin precio. */
  sin_precio?: boolean;
  /** De dónde sale el precio (etiqueta del cotizador): variante NN o NE y cómo se calculan los honorarios . */
  origen?: "NN" | "NE" | string | null;
  tipo_valor?: "fijo" | "calculable" | null;
  /** `tipo` que da la categoría del código en la O.S., sin el que fuerza la clínica.
   *  Con 'Honorarios individuales' o 'Sanatorio' siempre se ofrecen ayudantes. */
  tipo_codigo?: Tipo | null;
  galeno_nombre?: string | null;
  galeno_nivel?: number | null;
}

export interface PrestacionRead {
  id: number; periodo: string; cod_medico: string;
  /** Versión de la factura donde está la fila: 1 = original, >1 = complementaria. */
  version?: number | null;
  /** NRO_SOCIO del médico ejecutor (solo si el payee es una clínica); precarga el campo. */
  cod_medico_ejecutor?: string | null;
  /** @deprecated Ahora es igual a `id`. Viene por compatibilidad; usar `id` como identificador. */
  nro_orden?: string | null;
  cod_obra_social?: string | null;
  /** Resuelto en batch contra `obras_sociales` — no viene "crudo" del ORM. */
  nombre_obra_social?: string | null;
  cod_nomenclador?: string | null;
  /** Descripción del nomenclador, resuelta en batch por `nomenclador_id`. */
  descripcion?: string | null;
  tipo?: Tipo | null;
  /** "Medico" | "Ayudante" | "Gastos", derivado de qué monto está en >0. Siempre viene poblado (tanto en el listado como en el detalle) . */
  tipo_prestador?: TipoPrestador | null;
  grupo_equipo_id?: number | null;
  sesion?: number | null; cantidad?: number | null;
  honorarios?: Money | null; gastos?: Money | null; ayudante?: Money | null;
  importe_total?: Money | null;
  coseguro?: Money | null;
  estado?: EstadoPrestacion | null;
  origen_carga?: "medico" | "colegio" | null;
  fecha_practica?: string | null;
  fecha_prescripcion?: string | null;
  dni_paciente?: string | null; nombre_paciente?: string | null;
  revisado?: boolean;
  autorizacion?: string | null;
  /** Cargada en $0 por falta de precio: conceptos pendientes ("H"/"G"/"A"). null = valorizada. */
  sin_valorizar?: string | null;
  cod_clinica?: number | null;
  tipo_calculo?: TipoCalculo | null;
  via?: ViaPractica | null;
  porcentaje?: number | null;
  /** Fecha/hora de CARGA (no de práctica) — columna `created`. */
  created_at?: string | null;
  /** NRO_SOCIO de quien cargó la prestación. */
  usuario?: string | null;
  /** Otros integrantes del equipo quirúrgico (típicamente los ayudantes). */
  grupo?: PrestacionRead[] | null;
}

export type PrestacionUpdate = Partial<PrestacionItem> & {
  /** Sólo en PATCH, no en el alta: cambiarlos mueve la fila a otra cabecera `facturacion` (cod_obr+periodo+version) y la re-cotiza. */
  cod_obra_social?: string;
  periodo?: string;
};

export interface MoverPeriodoPayload {
  cod_obra: string; periodo_origen: string;
  ids: number[]; direccion: "siguiente" | "anterior";
}
export interface MoverPeriodoResponse { ids_movidos: number[]; periodo_destino: string; }

export interface CierrePreviewResponse {
  cod_obra: string; periodo: string; cantidad: number; importe_total: Money; cerrado: boolean;
  /** Prestaciones cargadas en $0 por falta de precio. */
  sin_valorizar?: number;
  /** Con documentación digital no se cierra con prestaciones sin auditar. */
  documentacion_digital?: boolean;
  sin_auditar?: number;
}

/** Recálculo de precios de una factura abierta (o de un código de ella). */
export interface RecalculoPayload {
  cod_obra: string;
  periodo: string;
  /** Sin código: todas las prestaciones de la factura. */
  codigo?: string | null;
  /** true = vista previa: calcula y no graba. */
  dry_run: boolean;
}

export interface RecalculoFila {
  id: number;
  cod_medico: string;
  cod_nomenclador: string;
  /** Fecha con la que se cotizó: la de la práctica, o hoy si no tenía. */
  fecha_cotizacion: string | null;
  grupo_equipo_id: number | null;
  publicado: boolean;
  honorarios_antes: Money; gastos_antes: Money; ayudante_antes: Money;
  coseguro_antes: Money; importe_antes: Money;
  honorarios: Money; gastos: Money; ayudante: Money; coseguro: Money;
  importe_despues: Money;
  diferencia: Money;
}

export interface RecalculoOmitida {
  id: number;
  cod_medico: string;
  cod_nomenclador: string;
  fecha_practica: string | null;
  motivo: string;
}

export interface RecalculoResponse {
  dry_run: boolean;
  cod_obra: string;
  periodo: string;
  codigo: string | null;
  version: number;
  total: number;
  cambian: number;
  sin_cambios: number;
  omitidas: number;
  publicadas_afectadas: number;
  importe_antes: Money;
  importe_despues: Money;
  diferencia: Money;
  filas: RecalculoFila[];
  omitidas_detalle: RecalculoOmitida[];
}

export interface CierrePayload {
  cod_obra: string;
  periodo: string;
  tipo_factura?: string;
  nro_factura?: string;
  archivo?: File | null;
}

export interface CierreResponse {
  id_factura: number; cod_obra: string; periodo: string; cantidad: number; importe_total: Money;
  documento_url?: string | null;
}

export interface ListarPrestacionesParams {
  /** ID exacto (PK). Primer campo del buscador de la pantalla de consulta. */
  id?: number;
  cod_obra?: string; periodo?: string; cod_medico?: string; cod_nomenclador?: string;
  estado?: EstadoPrestacion; tipo?: Tipo;
  grupo_equipo_id?: number;
  dni_paciente?: string; nombre_paciente?: string;
  fecha_desde?: string; fecha_hasta?: string;
  /** Sólo prestaciones cuya cabecera de facturación sigue abierta. */
  solo_facturas_abiertas?: boolean;
  q?: string;
  /** Busca el texto en `nro_orden` O en `autorizacion`. */
  orden_o_autorizacion?: string;
  /** true = sólo lo que el Colegio publicó ("Mi recepción"); omitido = todo. */
  publicado?: boolean;
  limit?: number; offset?: number;
}

export interface PeriodoPropio {
  periodo: string;
  periodo_label: string;
}

export interface FacturaRead {
  id_prestaciones: number;
  id_cliente: number;
  /** 1 = factura original del período; 2+ = complementos, en orden de apertura. Solo lectura. */
  version: number;
  tipo_factura: string | null;
  nro_factura: string | null;
  tipo_factura_2: string | null;
  nro_factura_2: string | null;
  tipo_factura_3: string | null;
  nro_factura_3: string | null;
  periodo: string;
  periodo_label: string;
  cod_obr: string;
  fecha: string | null;
  fecha_envio: string | null;
  fecha_recep: string | null;
  importe: number | null;
  afip: string | null;
  usuario: string | null;
  /** NOMBRE resuelto contra listado_medico (batch, no persistido). */
  usuario_nombre?: string | null;
  estado: string | null;
  /** En un complemento nace en "C": la fase médico está cerrada, es carga exclusiva del Colegio. */
  estado_doctor?: string | null;
  created: string | null;
  documento_url?: string | null;
  /** Quién/cuándo se creó esta cabecera (alta, no cierre) — `null` en filas históricas anteriores a este campo. */
  creado_por?: string | null;
  creado_en?: string | null;
  creado_por_nombre?: string | null;
  /** Nombre de la obra social (lo resuelve el backend en la lista). */
  nombre_obra_social?: string | null;
  /** true si al menos una fila de detalle_facturacion de esta OS+período (cualquier
   *  versión) está publicada — visibilidad hacia el médico. Se actualiza en bloque
   *  con `publicarPeriodo`, único camino de la app para tocar este flag. */
  publicado: boolean;
}

export interface PublicarPeriodoPayload {
  cod_obra: string;
  periodo: string;
  publicado: boolean;
}

export interface PublicarPeriodoResponse {
  cod_obra: string;
  periodo: string;
  publicado: boolean;
  filas_actualizadas: number;
}

// ── Registro de facturación (auditoría administrativa, scope facturacion:registro) ──
export interface CargaPorUsuario {
  usuario: string;
  nombre?: string | null;
  cantidad_prestaciones: number;
  importe_total: Money;
}

export interface CierresPorUsuario {
  usuario: string;
  nombre?: string | null;
  cantidad_facturas: number;
  importe_total: Money;
}

export interface RegistroPorUsuarioParams {
  cod_obra?: string;
  periodo?: string;
  desde?: string;
  hasta?: string;
  limit?: number;
}

export interface ComplementoCreate {
  cod_obra: string;
  periodo: string;
}

export interface ListarFacturasParams {
  cod_obra?: string;
  periodo?: string;
  usuario?: string;
  estado?: string;
  /** true = solo complementos (v2+); false = solo originales (v1); omitido = todas. */
  solo_complementos?: boolean;
  q?: string;
  /** Nro de expediente: trae esa factura, sea original o complemento. */
  expediente?: number;
  limit?: number;
  offset?: number;
}

export type TipoPrestador = "Medico" | "Ayudante" | "Gastos" | "Pediatra";

export interface PrestacionFacturaDetalle {
  id: number;
  periodo: string;
  autorizacion: string | null;
  fecha_practica: string | null;
  /** Sólo en las O.S. que la usan (426 / 271). */
  fecha_prescripcion?: string | null;
  /** Fecha/hora de CARGA (no de práctica) — columna `created`. */
  created?: string | null;
  codigo: string | null;
  /** Opcional: no confirmado que el backend lo mande todavía en este endpoint. */
  via?: ViaPractica | null;
  nro_afiliado: string | null;
  nombre_paciente?: string | null;
  cantidad: number | null;
  sesion: number | null;
  porcentaje: number | null;
  honorarios: Money | null;
  gastos: Money | null;
  /** Lo que cobra el ayudante (en sus filas honorarios/gastos van en 0). */
  ayudante?: Money | null;
  coseguro?: Money | null;
  /** Clínica donde se hizo la prestación (null si no hubo). */
  cod_clinica?: number | null;
  nombre_clinica?: string | null;
  tipo_prestador: TipoPrestador | null;
  subtotal: Money | null;
  tipo: Tipo | null;
  revisado: boolean;
  estado: EstadoPrestacion | null;
  /** Vínculo ayudante/gastos → prestación cabeza de equipo (grupo_equipo_id == su propio id). null si no tiene equipo quirúrgico asociado. */
  grupo_equipo_id?: number | null;
  id_especialidad?: number | null;
  especialidad_nombre?: string | null;
  /** Documentación digital (sólo con la obra social habilitada): si el código la exige y cuántos archivos tiene. */
  requiere_documentacion?: boolean;
  documentos_count?: number;
}

/** Un archivo de la documentación digital de una prestación. */
export interface DocumentoPrestacion {
  id: number;
  nombre: string;
  /** Ruta de la API: pide token, se abre con `abrirAdjunto()`. */
  url: string | null;
  content_type: string;
  size: number;
  origen: "medico" | "colegio";
  posicion: number;
  created_at?: string | null;
}

interface PrestadorFacturaGrupo {
  cod_medico: string;
  nombre: string | null;
  matricula: number | null;
  cantidad_prestaciones: number;
  total_cantidad: number;
  total_honorarios: Money;
  total_gastos: Money;
  total_subtotal: Money;
  prestaciones: PrestacionFacturaDetalle[];
}

/** Mismos estados que `FACTURA_ESTADOS_CERRADOS` en el backend (service.py): 'C' es el actual, 'L'/'LC' los históricos. */
export const FACTURA_ESTADOS_CERRADOS = new Set(["C", "L", "LC"]);

/** `estado` de una factura o prestación archivada. */
export const ESTADO_ARCHIVADA = "I";

export type AccionFactura = "reabrir" | "archivar" | "desarchivar";

export interface AccionesFacturaResponse {
  accion: AccionFactura;
  /** Por qué no se puede. Vacío = se puede. */
  bloqueos: string[];
  cantidad: number;
  importe_total: string;
}

export interface FacturaDetalleResponse {
  id_factura: number;
  version: number;
  archivado?: { motivo: string; archivado_por: string; archivado_en: string } | null;
  periodo: string;
  periodo_label: string;
  cod_obra: string;
  estado: string | null;
  estado_doctor: string | null;
  // Datos de la cabecera para el encabezado del listado.
  es_complemento?: boolean;
  nombre_obra_social?: string | null;
  numeros_factura?: string[];
  fecha_cierre?: string | null;
  fecha_envio?: string | null;
  fecha_recepcion?: string | null;
  cerrada_por?: string | null;
  creada_por?: string | null;
  creada_en?: string | null;
  documento_url?: string | null;
  afip?: string | null;
  otras_versiones?: { id_factura: number; version: number }[];
  total_prestaciones: number;
  total_importe: Money;
  /** La obra social trabaja con documentación digital: ahí «Total a facturar» suma sólo lo auditado y no se cierra con prestaciones sin auditar. */
  documentacion_digital?: boolean;
  prestadores: PrestadorFacturaGrupo[];
}

// ── Ficha completa de una prestación (pantalla de consulta, solo lectura) ────
// A diferencia de `PrestacionRead` (recortado, pensado para el formulario de edición), acá viene la fila TAL CUAL está en la base, sin recortes.
interface PrestacionCruda {
  id_detalle_prestaciones: number;
  periodo: string;
  periodo_label?: string | null;
  created?: string | null;
  usuario?: string | null;
  origen_carga?: "medico" | "colegio" | null;
  estado?: string | null;
  revisado: boolean;
  version: number;
  cod_med?: string | null;
  cod_med_ejecutor?: string | null;
  cod_clinica?: number | null;
  cod_obr?: string | null;
  cod_nom?: string | null;
  nomenclador_id?: number | null;
  nro_orden?: string | null;
  autorizacion?: string | null;
  grupo_equipo_id?: number | null;
  id_especialidad?: number | null;
  dni_p?: string | null;
  nom_ape_p?: string | null;
  diag?: string | null;
  fecha_practica?: string | null;
  fecha_prescripcion?: string | null;
  tipo?: Tipo | null;
  tipo_orden?: string | null;
  categoria?: string | null;
  via?: ViaPractica | null;
  sesion?: number | null;
  cantidad?: number | null;
  porc?: number | null;
  manual?: TipoCalculo | null;
  tipo_prestador?: TipoPrestador | null;
  honorarios?: Money | null;
  gastos?: Money | null;
  ayudante?: Money | null;
  importe_total?: Money | null;
  coseguro: Money;
  calculo_snapshot?: unknown;
  validacion_estado?: string | null;
  validacion_detalle?: string | null;
  validacion_respuesta?: unknown;
  validacion_anulada: boolean;
  orden_path?: string | null;
  orden_url?: string | null;
  // legacy CMC — casi siempre vacíos en filas cargadas por este módulo
  tpo_funcion?: string | null;
  tpo_serv?: string | null;
  cod_med_indica?: string | null;
  codigo_oms?: string | null;
  nro_vias?: number | null;
  fin_semana?: string | null;
  nocturno?: string | null;
  feriado?: string | null;
  urgencia?: string | null;
}

interface SocioRef {
  nro_socio: number;
  nombre?: string | null;
  matricula_prov?: number | null;
  categoria?: string | null;
  es_organizacion: boolean;
}

interface ObraSocialRef {
  nro_obrasocial: number;
  nombre?: string | null;
}

interface NomencladorRef {
  id: number;
  codigo: string;
  descripcion?: string | null;
  categoria?: string | null;
  complejidad?: string | null;
  /** true = no había vínculo persistido (`nomenclador_id`); se resolvió por código. */
  resuelto_por_codigo: boolean;
}

interface AfiliadoRef {
  id: number;
  dni: string;
  nombre: string;
}

interface AuditoriaEvento {
  id: number;
  timestamp: string;
  method: string;
  status_code: number;
  nro_socio?: number | null;
  nombre?: string | null;
  role?: string | null;
  ip?: string | null;
  request_body?: string | null;
}

/** Por qué el Colegio elimina una prestación. `equipo_editado` no se elige: lo manda la
 * carga al quitar o reemplazar un integrante del equipo. */
export type MotivoEliminacion =
  | "duplicado"
  | "error_carga"
  | "sin_documentacion"
  | "sin_autorizacion"
  | "otro"
  | "equipo_editado";

export const MOTIVO_ELIMINACION_LABEL: Record<MotivoEliminacion, string> = {
  duplicado: "Duplicada",
  error_carga: "Error de carga",
  sin_documentacion: "Sin documentación",
  sin_autorizacion: "Sin autorización",
  otro: "Otro",
  equipo_editado: "Se editó el equipo",
};

/** Los que se eligen en el diálogo de eliminar, en este orden. */
export const MOTIVOS_ELIMINACION_ELEGIBLES: MotivoEliminacion[] = [
  "duplicado", "error_carga", "sin_documentacion", "sin_autorizacion", "otro",
];

/** Evento del historial de la prestación (`audit_log_facturacion`). */
export interface HistorialEvento {
  id: number;
  ocurrido_en: string;
  tipo: string;
  estado_antes?: string | null;
  estado_despues?: string | null;
  actor_tipo: string;
  actor_socio?: number | null;
  actor_nombre?: string | null;
  motivo_codigo?: string | null;
  motivo_texto?: string | null;
  cambios?: Record<string, [unknown, unknown]> | null;
  contexto?: Record<string, unknown> | null;
  fuente: string;
}

export type ClaseEstadoFicha =
  | "vigente"
  | "cerrada"
  | "liquidada"
  | "eliminada_colegio"
  | "eliminada_medico"
  | "eliminada"
  | "rechazada_os"
  | "archivada";

/** La franja de estado de la ficha: quién la eliminó y por qué, o qué respondió la O.S. */
export interface EstadoFicha {
  clase: ClaseEstadoFicha;
  motivo_codigo?: string | null;
  motivo_texto?: string | null;
  actor_tipo?: string | null;
  actor_socio?: number | null;
  actor_nombre?: string | null;
  ocurrido_en?: string | null;
  respuesta_os?: string | null;
}

export interface PrestacionFicha {
  prestacion: PrestacionCruda;
  estado: EstadoFicha;
  medico?: SocioRef | null;
  clinica?: SocioRef | null;
  cargado_por?: SocioRef | null;
  obra_social?: ObraSocialRef | null;
  nomenclador?: NomencladorRef | null;
  paciente?: AfiliadoRef | null;
  factura?: FacturaRead | null;
  equipo: PrestacionRead[];
  /** El más reciente primero. */
  historial: HistorialEvento[];
  /** Peticiones de la auditoría general: lo que hay de antes del historial. */
  auditoria: AuditoriaEvento[];
}

export const detailMessage = (detail: unknown): string =>
  typeof detail === "string" ? detail : (detail as { mensaje?: string } | null)?.mensaje ?? "Error";

/** "Original" para la v1; los complementos se numeran desde 1 (v2 = "Complemento 1"). */
export const versionLabel = (version: number): string =>
  version <= 1 ? "Original" : `Complemento ${version - 1}`;
