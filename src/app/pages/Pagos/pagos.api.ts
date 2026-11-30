// Todas las llamadas de Liquidación (pagos, lotes, deducciones, recibos). Las pantallas no conocen las URL.

import { delJSON, delJSONBody, getJSON, patchJSON, postJSON, putForm, putJSON } from "@/app/shared/lib/http";
import type { Parametros } from "@/app/shared/lib/http";
import type {
  Ajuste,
  AtencionSearchRow,
  FacturaDisp,
  FacturaPagoDisp,
  Liquidacion,
  LoteAjuste,
  LoteListItem,
  MedicoResult,
  ObraSocial,
  Pago,
  PeriodoDisp,
  RefacturacionListItem,
  TipoFacturaRefact,
} from "./types";
import { DELETE_LOTE_URL, PERIODOS_DISP_URL } from "./utiles";
import { ADELANTO_ESTADO_URL, ADELANTOS_LISTA_URL, type AdelantoListaRow } from "./Adelantos/utiles";
import { COMPENSACION_ESTADO_URL, COMPENSACIONES_LISTA_URL, type Compensacion } from "./Compensaciones/utiles";
import { ESTADO_URL, ITEM_URL, ITEMS_URL, LOTE_URL } from "./LoteDetalle/utiles";

type Id = string | number;

// ── Pagos ─────────────────────────────────────────────────────────

const PAGOS_URL = "/api/pagos/";
const PAGO_URL = (id: Id) => `/api/pagos/${id}`;

export type PagoNuevo = { anio: number; mes: number; descripcion?: string };

export const listarPagos = (params: Parametros) => getJSON<Pago[]>(PAGOS_URL, params);
export const crearPago = (body: PagoNuevo) => postJSON<Pago>(PAGOS_URL, body);
export const borrarPago = (id: Id) => delJSON(`${PAGOS_URL}${id}`);
export const getPago = (id: Id) => getJSON<Pago>(PAGO_URL(id));
// Cerrar, reabrir, marcar pagado y generar recibos recalculan el resumen de todos los socios en un solo pedido: con
// ~600 socios tardan más de los 15 s que tienen las demás llamadas (el servidor termina bien, pero la pantalla ya
// había cortado y no mostraba el resultado).
const ACCION_LARGA = { timeout: 180_000 };

export const cerrarPago = (id: Id) => postJSON<Pago>(`/api/pagos/${id}/cerrar`, undefined, ACCION_LARGA);
export const reabrirPago = (id: Id) => postJSON<Pago>(`/api/pagos/${id}/reabrir`, undefined, ACCION_LARGA);
export const marcarPagado = (id: Id) => postJSON<Pago>(`/api/pagos/${id}/marcar_pagado`, undefined, ACCION_LARGA);
export const editarPago = (id: Id, body: { descripcion: string | null }) => putJSON<Pago>(PAGO_URL(id), body);

/** Socio al que se le retiene Ganancias sin un CUIT válido (va con la escala de persona humana). */
export type SocioSinCuit = { medico_id: number; nro_socio: number | null; nombre: string; cuit: string | null; motivo: string };
/** Lo que conviene resolver antes de cerrar el pago: no frena nada. */
export type AvisosPago = { ganancias_sin_cuit: SocioSinCuit[] };
export const getAvisosPago = (id: Id) => getJSON<AvisosPago>(`/api/pagos/${id}/avisos`);

// ── Obras sociales y períodos ─────────────────────────────────────

export const listarObrasSociales = () => getJSON<ObraSocial[]>("/api/obras_social/");
export const listarPeriodosDisponibles = (obraSocialId: number) =>
  getJSON<PeriodoDisp[]>(PERIODOS_DISP_URL(obraSocialId));
export const listarFacturasParaLotes = (obraSocialId: number) =>
  getJSON<FacturaDisp[]>(`/api/periodos/disponibles_lotes_ajustes?obra_social_id=${obraSocialId}`);
// Se refactura una factura que ya puede tener lote y refacturaciones anteriores: van todas.
export const listarFacturasParaRefacturar = (obraSocialId: number) =>
  getJSON<FacturaDisp[]>(`/api/periodos/disponibles_lotes_ajustes?obra_social_id=${obraSocialId}&incluir_con_lote=true`);

// ── Facturas de un pago ───────────────────────────────────────────

export const urlLiquidacion = (id: number) => `/api/liquidacion/liquidaciones_por_os/${id}`;

export type LiquidacionNueva = { pago_id: number; obra_social_id: number; factura_id: number; porcentaje_pago?: number };

// El último porcentaje con que se pagó una factura de esa obra social (100 si nunca se pagó). Sólo una sugerencia.
export const porcentajeSugerido = (obraSocialId: number) =>
  getJSON<{ obra_social_id: number; porcentaje_pago: string }>("/api/liquidacion/liquidaciones_por_os/porcentaje_sugerido", {
    obra_social_id: obraSocialId,
  });
export const cambiarPorcentajePago = (liquidacionId: number, porcentaje: number) =>
  patchJSON<Liquidacion>(`/api/liquidacion/liquidaciones_por_os/${liquidacionId}/porcentaje`, { porcentaje_pago: porcentaje });

export const listarLiquidacionesDePago = (pagoId: number) =>
  getJSON<Liquidacion[]>(`/api/liquidacion/liquidaciones_por_os/?pago_id=${pagoId}`);
export const listarFacturasParaPago = (obraSocialId: number, pagoId: number) =>
  getJSON<FacturaPagoDisp[]>("/api/periodos/facturas_para_pago", { obra_social_id: obraSocialId, pago_id: pagoId });
export const crearLiquidacion = (body: LiquidacionNueva) =>
  postJSON<Liquidacion>("/api/liquidacion/liquidaciones_por_os/crear", body);
export const getLiquidacionPorOs = (id: Id) => getJSON<Liquidacion>(`/api/liquidacion/liquidaciones_por_os/${id}`);
export const detallesVista = <T>(id: Id, search?: string, medicoId?: string) => {
  const p = new URLSearchParams();
  if (search) p.set("search", search);
  if (medicoId) p.set("medico_id", medicoId);
  return getJSON<T[]>(`/api/liquidacion/liquidaciones_por_os/${id}/detalles_vista?${p}`);
};

// ── Adelantos y compensaciones dentro de un pago ──────────────────

export const listarAdelantosDePago = (pagoId: number) => getJSON<AdelantoListaRow[]>(ADELANTOS_LISTA_URL, { pago_id: pagoId });
export const listarCompensacionesDePago = (pagoId: number) =>
  getJSON<{ items: Compensacion[] }>(COMPENSACIONES_LISTA_URL, { pago_id: pagoId });
export const quitarAdelantoDelPago = (id: number) => patchJSON(ADELANTO_ESTADO_URL(id), { estado: "C" });
export const quitarCompensacionDelPago = (id: number) => patchJSON(COMPENSACION_ESTADO_URL(id), { estado: "pendiente" });

// ── Lotes de ajustes (débitos y créditos, refacturaciones) ────────

const LISTA_LOTES_URL = "/api/lotes/snaps/lista";

export type LoteNuevo = { obra_social_id: number; mes_periodo: number; anio_periodo: number };
export type LoteConFacturaNuevo = { obra_social_id: number; factura_id: number };
export type RefacturacionNueva = { obra_social_id: number; factura_id: number };
export type ItemLote = {
  tipo: string;
  honorarios: number;
  gastos: number;
  observacion: string | null;
  /** Sólo en lotes sin factura: % de este ítem que se paga (100 = todo). */
  porcentaje_pago?: number;
  /** Cargar igual un débito que supera el importe de la prestación (sin esto la API contesta 409 con el aviso). */
  confirmar_exceso?: boolean;
} & ({ id_atencion: number } | { medico_id: number });
export type ItemLoteEditado = {
  tipo: string;
  honorarios: number;
  gastos: number;
  observacion: string | null;
  porcentaje_pago?: number;
  confirmar_exceso?: boolean;
};

export const listarLotes = (params: Record<string, string>) =>
  getJSON<LoteListItem[]>(`${LISTA_LOTES_URL}?${new URLSearchParams(params)}`);
export const listarRefacturaciones = (params: Record<string, string>) =>
  getJSON<RefacturacionListItem[]>(`${LISTA_LOTES_URL}?${new URLSearchParams({ tipo: "refacturacion", ...params })}`);
export const borrarLote = (id: number) => delJSON(DELETE_LOTE_URL(id));
export const obtenerOCrearLote = (body: LoteConFacturaNuevo) =>
  postJSON<LoteAjuste>("/api/lotes/snaps/obtener_o_crear", body);
export const crearLoteSinFactura = (body: LoteNuevo) =>
  postJSON<LoteAjuste>("/api/lotes/snaps/crear_sin_factura", body);
export const crearRefacturacion = (body: RefacturacionNueva) =>
  postJSON<LoteAjuste>("/api/lotes/snaps/crear_refacturacion", body);

export const getLote = (id: Id) => getJSON<LoteAjuste>(LOTE_URL(id));
export const buscarAtenciones = (qs: URLSearchParams | string) =>
  getJSON<AtencionSearchRow[]>(`/api/lotes/snaps/buscar_atenciones?${qs}`);
// El mismo buscador de socios que usan Deducciones, Adelantos y Compensaciones: sólo números = N° de socio, nombre y
// matrícula; con letras = nombre y matrícula; primero lo exacto (ver /api/medicos/selector).
export const buscarMedicos = (q: string) =>
  getJSON<MedicoResult[]>("/api/medicos/selector", { q, limit: 20 });
// Los dos devuelven el ajuste ya guardado, con sus datos enriquecidos: la pantalla lo inserta o reemplaza sin recargar el lote.
export const agregarItem = (loteId: Id, body: ItemLote) => postJSON<Ajuste>(ITEMS_URL(loteId), body);
export const editarItem = (loteId: Id, ajusteId: number, body: ItemLoteEditado) =>
  putJSON<Ajuste>(ITEM_URL(loteId, ajusteId), body);
export const borrarItem = (loteId: Id, ajusteId: number) => delJSON(ITEM_URL(loteId, ajusteId));
// `porcentaje_pago` sólo al pasar al pago ("L"): se aplica a todos los ítems; sin él, cada uno entra con el suyo.
export const cambiarEstadoLote = (loteId: Id, estado: string, porcentaje_pago?: number) =>
  patchJSON<LoteAjuste>(ESTADO_URL(loteId), { estado, porcentaje_pago });

// Factura nueva de una refacturación (tipo, número y un archivo). Los tres devuelven el lote completo; el primero
// agrega `advertencias` (p. ej. el número ya está en otra factura de la obra social: avisa, no bloquea).
const FACTURA_REFACT_URL = (loteId: Id) => `/api/lotes/snaps/${loteId}/factura_refact`;
export type LoteConAvisos = LoteAjuste & { advertencias?: string[] };
export const guardarFacturaRefact = (
  loteId: Id,
  body: { tipo_factura: TipoFacturaRefact | null; nro_factura: string | null },
) => patchJSON<LoteConAvisos>(FACTURA_REFACT_URL(loteId), body);
export const subirDocumentoRefact = (loteId: Id, archivo: File) => {
  const form = new FormData();
  form.append("archivo", archivo);
  return putForm<LoteAjuste>(`${FACTURA_REFACT_URL(loteId)}/documento`, form);
};
export const quitarDocumentoRefact = (loteId: Id) => delJSON<LoteAjuste>(`${FACTURA_REFACT_URL(loteId)}/documento`);

// ── Deducciones del Colegio ───────────────────────────────────────

const CONCEPTOS_URL = "/api/conceptos";

export const listarConceptos = <T>() => getJSON<T[]>(CONCEPTOS_URL);
export const editarConcepto = <T>(id: number, body: { precio: number; porcentaje: number }) =>
  patchJSON<T>(`/api/conceptos/${id}`, body);
export const getDeduccionesPorPago = <T>(pagoId: number) => getJSON<T>(`/api/deducciones/por_pago/${pagoId}`);
export const generarDescuento = <T>(pagoId: number, descId: number) =>
  postJSON<T>(`/api/deducciones/${pagoId}/colegio/bulk_generar_descuento/${descId}`);
export const deshacerDescuento = <T>(pagoId: number, descId: number) =>
  delJSON<T>(`/api/deducciones/${pagoId}/colegio/deshacer/${descId}`);
export const cancelarDeduccion = (id: number) => patchJSON(`/api/deducciones/${id}`, { estado: "cancelado" });

// ── Informes, vistas previas y recibos de un pago ─────────────────

export const getInforme = <T>(pagoId: number, tipo: string) => getJSON<T>(`/api/pagos/${pagoId}/informe/${tipo}`);
export const getVistaPrevia = <T>(pagoId: number) => getJSON<T>(`/api/pagos/${pagoId}/vista_previa`);

export const listarRecibos = <T>(pagoId: number, estado: string) => {
  const p = new URLSearchParams({ skip: "0", limit: "1000" });
  if (estado) p.set("estado", estado);
  return getJSON<T[]>(`/api/pagos/${pagoId}/recibos?${p}`);
};
export const generarRecibos = <T>(pagoId: number) =>
  postJSON<T>(`/api/pagos/${pagoId}/recibos/generar`, undefined, ACCION_LARGA);
export const borrarRecibos = (pagoId: number, body: { recibo_ids: number[] }) =>
  delJSONBody(`/api/pagos/${pagoId}/recibos`, body);
