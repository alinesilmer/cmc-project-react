import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useAppSnackbar } from "../../hooks/useAppSnackbar";
import { CheckCircle2, Loader2, MoreVertical, Pencil, Plus, Trash2, Wallet } from "lucide-react";

import SelectorMes from "@/app/components/ui/SelectorMes/SelectorMes";
import Button from "@/app/components/ui/Button/Button";
import Franja from "@/app/components/layout/Franja/Franja";
import Dialogo, { DialogoAviso, DialogoCampo, DialogoDatos } from "@/app/components/ui/Dialogo/Dialogo";
import AppSearchSelect, {
  type AppSearchSelectOption,
} from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import BotonDescarga from "@/app/components/ui/BotonDescarga/BotonDescarga";
import CuitSocio from "./CuitSocio";
import {
  deleteDeduccion,
  fetchCobrosDeduccion,
  fetchCondicionIvaMedico,
  fetchDeduccionesHistorial,
  fetchDeduccionesHistorialExport,
  fetchDescuentos,
  fetchMedicos,
  fetchOpenPago,
  fetchResumenPagoAbierto,
  pagarEnCaja,
  updateDeduccionEstado,
  updateDeduccionMonto,
} from "./api";
import type {
  ComprobanteCajaRef,
  CondicionIva,
  DeduccionCobro,
  DeduccionHistorialItem,
  DescuentoOption,
  MedicoOption,
  MedioPago,
  Pago,
  ResumenPagoAbierto,
  TipoFactura,
} from "./types";
import {
  CONDICIONES_IVA,
  MEDIOS_PAGO,
  facturaSugerida,
  formatMoney,
  hoyISO,
  monthLabel,
  rotuloCondicionIva,
  rotuloMedioPago,
} from "./types";
import { Filtros } from "@/app/components/ui/Caja/Caja";
import { filtroAncho } from "@/app/components/ui/Caja/filtroAncho";
import lq from "@/app/pages/Pagos/Liquidacion.module.scss";
import s from "./Deducciones.module.scss";
import { getErrorMessage } from "@/app/shared/lib/utiles";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import paleta from "@/app/styles/paleta.module.scss";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import { etiquetaConcepto, opcionDeConcepto } from "@/app/shared/lib/conceptos";
import { CMC_LOGO_SRC, fetchAsDataUrl } from "@/app/shared/lib/documentos/institucion";
import { periodoLargo } from "@/app/shared/lib/documentos/pdfFormatoA";
import { generarDeduccionesPdf, type FilaDeduccionPdf } from "./deduccionesPdf";
import { nroComprobante } from "@/app/pages/CobrosCaja/cobrosCaja.types";
import { abrirComprobante } from "@/app/pages/CobrosCaja/comprobantePdf";

const CONCEPTO_SALDO_DEUDOR = "Saldo deudor de débitos";

// En las deudas por débitos, `cuota_nro` guarda el pago de origen; no es un número de cuota.
const etiquetaCuota = (r: { descuento_nombre: string; cuota_nro: number; cuotas_total: number | null }) =>
  r.descuento_nombre === CONCEPTO_SALDO_DEUDOR
    ? `Pago #${r.cuota_nro}`
    : `${r.cuota_nro}/${r.cuotas_total ?? "—"}`;

const PAGE_SIZE = 50;

type Pestana = "pendientes" | "en_pago" | "aplicadas";

// «Adeudadas» (estado pendiente) incluye las vencidas (cuotas manuales de períodos anteriores): son las que más importan.
// «Pagadas» = todo lo que ya tiene algo cobrado, entero o en parte (una cuota de 10.000 con 8.000 cobrados sigue adeudada por 2.000 y también figura acá).
const PESTANAS: Array<{ key: Pestana; rotulo: string; estados: string[]; param: string }> = [
  { key: "pendientes", rotulo: "Adeudadas", estados: ["pendiente", "vencida"], param: "pendiente,vencida" },
  { key: "en_pago", rotulo: "En el pago", estados: ["en_pago"], param: "en_pago" },
  { key: "aplicadas", rotulo: "Pagadas", estados: ["con_cobros"], param: "con_cobros" },
];

type AccionLote = "agregar" | "quitar" | "eliminar";

const esPendiente = (r: DeduccionHistorialItem) => r.estado === "pendiente" || r.estado === "vencida";

// Lo que se muestra y se suma de cada fila: el SALDO mientras todavía se debe (una cuota de 10.000 con 8.000
// cobrados debe 2.000, como en el sistema anterior) y el importe de la cuota cuando ya no se debe nada.
const montoVisible = (r: DeduccionHistorialItem) =>
  esPendiente(r) || r.estado === "en_pago" ? Number(r.saldo_pendiente ?? r.monto ?? 0) : Number(r.monto ?? 0);
const cobradaEnParte = (r: DeduccionHistorialItem) => montoVisible(r) !== Number(r.monto ?? 0);
/** En «Pagadas» se muestra lo cobrado; si todavía queda algo por cobrar, se aclara cuánto. */
const montoCobrado = (r: DeduccionHistorialItem) => Number(r.monto_aplicado ?? 0);
const quedaSaldo = (r: DeduccionHistorialItem) => r.estado !== "aplicado" && Number(r.saldo_pendiente ?? 0) > 0.004;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// Fechas que llegan sin zona horaria («2026-08-27T06:09:00»): se muestran tal cual, sin correrlas de huso.
const partesFecha = (iso: string | null | undefined) => {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso) : null;
  return m ? { fecha: `${m[3]}/${m[2]}/${m[1]}`, hora: `${m[4]}:${m[5]}` } : null;
};

/** La fecha que cuenta en cada pestaña: cuándo se aplicó en las aplicadas y cuándo se creó en el resto. */
const fechaDe = (r: DeduccionHistorialItem, pestana: Pestana) =>
  partesFecha(pestana === "aplicadas" ? r.fecha_aplicacion : r.created_at);

const DeduccionesList: React.FC = () => {
  const navigate = useNavigate();
  const notify = useAppSnackbar();

  const [pestana, setPestana] = useState<Pestana>("pendientes");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<DeduccionHistorialItem[]>([]);
  const [total, setTotal] = useState(0);
  const [montoTotal, setMontoTotal] = useState(0);
  const [conteos, setConteos] = useState<Array<{ estado: string; cantidad: number; monto: number }>>([]);
  const [page, setPage] = useState(1);

  const [medicoId, setMedicoId] = useState<number | null>(null);
  const [conceptoId, setConceptoId] = useState<number | null>(null);
  const [desde, setDesde] = useState<Date | null>(null);
  const [hasta, setHasta] = useState<Date | null>(null);
  const [soloEnPago, setSoloEnPago] = useState(false);

  const [medicos, setMedicos] = useState<MedicoOption[]>([]);
  const [medicosLoading, setMedicosLoading] = useState(false);
  const [descuentos, setDescuentos] = useState<DescuentoOption[]>([]);

  const [pago, setPago] = useState<Pago | null>(null);
  const [resumen, setResumen] = useState<ResumenPagoAbierto | null>(null);

  const [seleccion, setSeleccion] = useState<Map<number, DeduccionHistorialItem>>(new Map());
  const [workingId, setWorkingId] = useState<number | null>(null);
  const [loteOcupado, setLoteOcupado] = useState(false);
  const [confirmarLote, setConfirmarLote] = useState<AccionLote | null>(null);
  const [menu, setMenu] = useState<{ ancla: HTMLElement; fila: DeduccionHistorialItem } | null>(null);
  const [cobrosDe, setCobrosDe] = useState<DeduccionHistorialItem | null>(null);
  const [cobros, setCobros] = useState<DeduccionCobro[] | null>(null);
  const [cobrosError, setCobrosError] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<DeduccionHistorialItem | null>(null);
  const [editMonto, setEditMonto] = useState("");
  const [editPagaPorCaja, setEditPagaPorCaja] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<DeduccionHistorialItem | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const hasOpenPago = Boolean(pago);
  const pestanaDef = PESTANAS.find((p) => p.key === pestana)!;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const cuentaDe = (p: (typeof PESTANAS)[number]) =>
    conteos.filter((c) => p.estados.includes(c.estado)).reduce((acc, c) => acc + c.cantidad, 0);

  // ── Opciones de los selectores ──────────────────────────────────────
  const medicoOptions = useMemo<AppSearchSelectOption[]>(
    // «3220 - NOMBRE»: el número de socio va primero, tanto en la lista como en lo que queda escrito al elegir
    () => medicos.map((m) => ({ id: m.id, label: m.nro_socio ? `${m.nro_socio} - ${m.nombre}` : m.nombre })),
    [medicos],
  );
  const descuentoOptions = useMemo<AppSearchSelectOption[]>(() => descuentos.map(opcionDeConcepto), [descuentos]);

  // «300 AFIP»: el número sale del catálogo de conceptos (la lista trae sólo el id y el nombre).
  const conceptoDe = useCallback(
    (r: Pick<DeduccionHistorialItem, "descuento_id" | "descuento_nombre">) => {
      const d = r.descuento_id != null ? descuentos.find((x) => x.id === r.descuento_id) : undefined;
      return etiquetaConcepto(d?.nro_colegio, d?.nombre ?? r.descuento_nombre);
    },
    [descuentos],
  );

  // ── Carga ───────────────────────────────────────────────────────────
  const filtrosBase = useCallback(
    () => ({
      medico_id: medicoId ?? undefined,
      descuento_id: conceptoId ?? undefined,
      mes_desde: desde ? desde.getMonth() + 1 : undefined,
      anio_desde: desde ? desde.getFullYear() : undefined,
      mes_hasta: hasta ? hasta.getMonth() + 1 : undefined,
      anio_hasta: hasta ? hasta.getFullYear() : undefined,
      estado: pestanaDef.param,
      solo_en_pago: pestana === "pendientes" && soloEnPago ? true : undefined,
    }),
    [medicoId, conceptoId, desde, hasta, pestanaDef.param, pestana, soloEnPago],
  );

  // Sólo vale la última respuesta: si se cambian filtros rápido, las anteriores llegan tarde y se descartan.
  const pedido = useRef(0);

  const loadPage = useCallback(async () => {
    const mio = ++pedido.current;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDeduccionesHistorial({ page, size: PAGE_SIZE, ...filtrosBase() });
      if (mio !== pedido.current) return;
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(Number(data.total ?? 0));
      setMontoTotal(Number(data.monto_total ?? 0));
      setConteos(
        (data.conteos ?? []).map((c) => ({ estado: c.estado, cantidad: Number(c.cantidad), monto: Number(c.monto) })),
      );
    } catch (e: any) {
      if (mio !== pedido.current) return;
      setError(getErrorMessage(e, "No se pudieron cargar las deducciones."));
    } finally {
      if (mio === pedido.current) setLoading(false);
    }
  }, [page, filtrosBase]);

  const loadPago = useCallback(async () => {
    try {
      const abierto = await fetchOpenPago();
      setPago(abierto);
      setResumen(abierto ? await fetchResumenPagoAbierto(abierto.id) : null);
    } catch {
      // Silencioso: el lateral no bloquea la lista.
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPage(), loadPago()]);
  }, [loadPage, loadPago]);

  useEffect(() => {
    void (async () => {
      try {
        setDescuentos(await fetchDescuentos());
      } catch {
        // Silencioso: sólo se pierde el filtro por concepto.
      }
    })();
  }, []);
  useEffect(() => { void loadPago(); }, [loadPago]);
  useEffect(() => { void loadPage(); }, [loadPage]);

  // Sólo vale la última búsqueda: al tipear rápido las anteriores llegan tarde y se descartan.
  const ultimaBusqueda = useRef(0);
  const searchMedicos = async (query: string) => {
    const mia = ++ultimaBusqueda.current;
    setMedicosLoading(true);
    try {
      const rows = await fetchMedicos(query);
      if (mia === ultimaBusqueda.current) setMedicos(rows);
    } finally {
      if (mia === ultimaBusqueda.current) setMedicosLoading(false);
    }
  };
  useEffect(() => { void searchMedicos(""); }, []);

  // Cualquier cambio de filtro o de pestaña vuelve a la primera página y suelta la selección.
  const cambiarFiltro = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
    setSeleccion(new Map());
  };

  const limpiarFiltros = () => {
    setMedicoId(null);
    setConceptoId(null);
    setDesde(null);
    setHasta(null);
    setSoloEnPago(false);
    setPage(1);
    setSeleccion(new Map());
  };
  const hayFiltros = medicoId != null || conceptoId != null || desde != null || hasta != null || soloEnPago;

  const irAPagina = (n: number) => {
    setPage(Math.min(Math.max(1, n), lastPage));
    setSeleccion(new Map());
  };

  // ── Selección ───────────────────────────────────────────────────────
  const seleccionables = items.filter((r) => r.estado !== "eliminado");
  const todasMarcadas = seleccionables.length > 0 && seleccionables.every((r) => seleccion.has(r.id));
  const algunaMarcada = seleccionables.some((r) => seleccion.has(r.id));

  const alternarTodas = () => setSeleccion(todasMarcadas || algunaMarcada ? new Map() : new Map(seleccionables.map((r) => [r.id, r])));
  const alternarFila = (r: DeduccionHistorialItem) =>
    setSeleccion((prev) => {
      const next = new Map(prev);
      if (next.has(r.id)) next.delete(r.id);
      else next.set(r.id, r);
      return next;
    });

  const marcadas = [...seleccion.values()];
  const sumaMarcadas = marcadas.reduce((acc, r) => acc + (pestana === "aplicadas" ? montoCobrado(r) : montoVisible(r)), 0);
  const puedeAgregar = marcadas.length > 0 && hasOpenPago && marcadas.every(esPendiente);
  const puedeQuitar = marcadas.length > 0 && marcadas.every((r) => r.estado === "en_pago");
  const puedeCaja = marcadas.length > 0 && marcadas.every(esPendiente);

  // ── Pagar en caja: medio de pago, tipo de IVA, tipo de factura y fecha (los 4 obligatorios) ──
  const [medioPago, setMedioPago] = useState<MedioPago | "">("");
  const [condicionIva, setCondicionIva] = useState<CondicionIva | "">("");
  const [ivaDelPadron, setIvaDelPadron] = useState<CondicionIva | null>(null);
  const [tipoFactura, setTipoFactura] = useState<TipoFactura | "">("");
  const [fechaCobro, setFechaCobro] = useState(hoyISO);
  const [cobrandoCaja, setCobrandoCaja] = useState(false);
  // El comprobante del último cobro, para ofrecer abrirlo.
  const [cobroHecho, setCobroHecho] = useState<{ comprobante: ComprobanteCajaRef; detalle: string } | null>(null);
  const bloqueCajaRef = useRef<HTMLElement>(null);

  // Un cobro en caja es de un solo médico: con cuotas de varios no se puede registrar.
  const medicoCaja = marcadas.length > 0 && new Set(marcadas.map((r) => r.medico_id)).size === 1 ? marcadas[0].medico_id : null;

  // Al elegir las cuotas de un médico, el tipo de IVA y la factura vienen completados con lo del padrón (se pueden cambiar).
  useEffect(() => {
    setCondicionIva("");
    setIvaDelPadron(null);
    setTipoFactura("");
    if (medicoCaja == null) return;
    let cancelado = false;
    fetchCondicionIvaMedico(medicoCaja)
      .then((r) => {
        if (cancelado || !r.condicion_iva) return;
        setCondicionIva(r.condicion_iva);
        setIvaDelPadron(r.condicion_iva);
        setTipoFactura(facturaSugerida(r.condicion_iva));
      })
      .catch(() => { /* sin sugerencia: se elige a mano */ });
    return () => { cancelado = true; };
  }, [medicoCaja]);

  const cambiarIva = (valor: string) => {
    const iva = valor as CondicionIva | "";
    setCondicionIva(iva);
    setTipoFactura(iva ? facturaSugerida(iva) : "");
  };

  const fechaCajaValida = Boolean(fechaCobro) && fechaCobro <= hoyISO();
  const cajaCompleta = medicoCaja != null && Boolean(medioPago && condicionIva && tipoFactura) && fechaCajaValida;

  const registrarCaja = async () => {
    if (!cajaCompleta || !medioPago || !condicionIva || !tipoFactura) return;
    setCobrandoCaja(true);
    try {
      const cobradas = await pagarEnCaja(marcadas.map((r) => r.id), {
        medio_pago: medioPago,
        condicion_iva: condicionIva,
        tipo_factura: tipoFactura,
        fecha_cobro: fechaCobro,
      });
      const resultado = `${plural(marcadas.length, "deducción", "deducciones")} ${marcadas.length === 1 ? "cobrada" : "cobradas"} en caja`;
      const comprobante = cobradas[0]?.comprobante_caja;
      if (comprobante) setCobroHecho({ comprobante, detalle: `${resultado} · ${marcadas[0].medico_nombre} · ${formatMoney(sumaMarcadas)}` });
      else notify(`${resultado}.`);
      setSeleccion(new Map());
      setMedioPago("");
      setFechaCobro(hoyISO());
      await refreshAll();
    } catch (e) {
      notify(getErrorMessage(e, "No se pudo registrar el pago en caja."), "error");
    } finally {
      setCobrandoCaja(false);
    }
  };

  const verComprobante = async (id: number) => {
    try {
      await abrirComprobante(id);
      setCobroHecho(null);
    } catch (e) {
      notify(getErrorMessage(e, "No se pudo armar el comprobante. Lo podés abrir desde Cobros en caja."), "error");
    }
  };

  // «Pagar en caja» desde el menú de una fila: la deja sola en la selección y lleva al bloque de datos.
  const irAlCobroEnCaja = (r: DeduccionHistorialItem) => {
    setSeleccion(new Map([[r.id, r]]));
    window.setTimeout(() => bloqueCajaRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 0);
  };

  // ── Acciones sobre una fila ─────────────────────────────────────────
  // La API devuelve a pendiente, en el acto, la de un médico que no participa del pago: hay que mirar cómo quedó.
  const onChangeEstado = async (r: DeduccionHistorialItem, next: "en_pago" | "pendiente") => {
    setWorkingId(r.id);
    try {
      const quedo = await updateDeduccionEstado(r.id, next);
      if (next === "pendiente") notify("Deducción quitada del pago.");
      else if (quedo.estado === "en_pago") notify("Deducción agregada al pago.");
      else notify("No se agregó: el médico no participa de este pago. La deducción sigue pendiente.", "warning");
      await refreshAll();
    } catch (e) {
      notify(getErrorMessage(e, "No se pudo actualizar el estado."), "error");
    } finally {
      setWorkingId(null);
    }
  };

  const onDelete = (row: DeduccionHistorialItem) => {
    setCancelError(null);
    setCancelTarget(row);
  };

  const confirmDelete = async () => {
    if (!cancelTarget) return;
    setCancelError(null);
    setWorkingId(cancelTarget.id);
    try {
      await deleteDeduccion(cancelTarget.id);
      setCancelTarget(null);
      notify("Deducción eliminada.");
      await refreshAll();
    } catch (e: any) {
      setCancelError(getErrorMessage(e, "No se pudo eliminar la deducción."));
    } finally {
      setWorkingId(null);
    }
  };

  const openEdit = (row: DeduccionHistorialItem) => {
    setEditTarget(row);
    setEditMonto(String(Number(row.monto ?? 0)));
    setEditPagaPorCaja(row.paga_por_caja);
  };

  const saveEditMonto = async () => {
    if (!editTarget) return;
    const parsed = Number(String(editMonto).replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      notify("El monto debe ser mayor a 0.", "error");
      return;
    }
    setWorkingId(editTarget.id);
    try {
      await updateDeduccionMonto(editTarget.id, parsed, editPagaPorCaja);
      setEditTarget(null);
      notify("Deducción actualizada correctamente.");
      await refreshAll();
    } catch (e: any) {
      notify(getErrorMessage(e, "No se pudo editar el monto."), "error");
    } finally {
      setWorkingId(null);
    }
  };

  // ── Acciones sobre lo seleccionado (sólo la página actual: hasta 50 pedidos a la vez) ──
  const ejecutarLote = async (accion: AccionLote) => {
    const filas = [...seleccion.values()];
    setConfirmarLote(null);
    setLoteOcupado(true);
    const hacer: Record<AccionLote, (r: DeduccionHistorialItem) => Promise<unknown>> = {
      agregar: (r) => updateDeduccionEstado(r.id, "en_pago"),
      quitar: (r) => updateDeduccionEstado(r.id, "pendiente"),
      eliminar: (r) => deleteDeduccion(r.id),
    };
    const resultados = await Promise.allSettled(filas.map((r) => hacer[accion](r)));
    const fallaron = resultados.filter((x) => x.status === "rejected");
    // Agregadas que la API devolvió a pendiente porque el médico no participa del pago.
    const afuera = accion === "agregar"
      ? resultados.filter((x) => x.status === "fulfilled" && (x.value as DeduccionHistorialItem).estado !== "en_pago").length
      : 0;
    const ok = resultados.length - fallaron.length - afuera;
    const verbo: Record<AccionLote, string> = {
      agregar: "agregadas al pago",
      quitar: "quitadas del pago",
      eliminar: "eliminadas",
    };
    notify(
      `${plural(ok, "deducción", "deducciones")} ${verbo[accion]}${
        afuera ? `, ${afuera} ${afuera === 1 ? "sigue pendiente" : "siguen pendientes"} porque el médico no participa` : ""
      }${fallaron.length ? `, ${fallaron.length} fallaron` : ""}.`,
      fallaron.length ? "error" : afuera ? "warning" : undefined,
    );
    setSeleccion(new Map());
    setLoteOcupado(false);
    await refreshAll();
  };

  const textoConfirmacion = (accion: AccionLote, n: number) => {
    const d = plural(n, "deducción", "deducciones");
    switch (accion) {
      case "agregar": return `¿Agregar ${d} al pago de ${pago ? monthLabel(pago.mes, pago.anio) : "este mes"}?`;
      case "quitar": return `¿Quitar ${d} del pago? Vuelven a estado pendiente.`;
      case "eliminar": return `¿Eliminar ${d}? Esta acción no se puede deshacer.`;
    }
  };

  // ── Descargas ───────────────────────────────────────────────────────
  const buildExportParams = () => filtrosBase();

  // Las filas que se exportan (PDF y Excel): todas las que cumplen los filtros, no sólo la página.
  const filasExportadas = (data: DeduccionHistorialItem[]): FilaDeduccionPdf[] =>
    data.map((row) => ({
      medico: row.medico_nombre,
      nroSocio: row.nro_socio,
      concepto: conceptoDe(row),
      fecha: partesFecha(row.created_at)?.fecha ?? "",
      periodo: periodoLargo(row.mes_periodo, row.anio_periodo),
      descontadaEl: partesFecha(row.fecha_aplicacion)?.fecha,
      monto: pestana === "aplicadas" ? montoCobrado(row) : montoVisible(row),
    }));

  const exportExcel = async () => {
    try {
      const { downloadExcelSheet } = await import("@/app/shared/lib/excelExport");
      const filas = filasExportadas(await fetchDeduccionesHistorialExport(buildExportParams()));
      const aplicadas = pestana === "aplicadas";
      // Mismas columnas que el PDF, sin cuota, estado ni origen (H-011); el nº de socio, que en el PDF va debajo del
      // nombre, acá tiene su columna para poder filtrar.
      const rows: Record<string, unknown>[] = filas.map((f) => ({
        "Médico": f.medico,
        "Nº socio": f.nroSocio ?? "",
        Concepto: f.concepto,
        Fecha: f.fecha,
        "Período": f.periodo,
        ...(aplicadas ? { "Descontada el": f.descontadaEl ?? "" } : {}),
        Monto: f.monto,
      }));
      if (filas.length > 0) {
        rows.push({
          "Médico": "TOTAL", "Nº socio": "", Concepto: "", Fecha: "", "Período": "",
          ...(aplicadas ? { "Descontada el": "" } : {}),
          Monto: filas.reduce((s, f) => s + f.monto, 0),
        });
      }
      await downloadExcelSheet("deducciones.xlsx", "Deducciones", rows);
    } catch (e) {
      notify(getErrorMessage(e, "No se pudo exportar a Excel."), "error");
    }
  };

  const exportPdf = async () => {
    try {
      const [data, logo] = await Promise.all([
        fetchDeduccionesHistorialExport(buildExportParams()),
        fetchAsDataUrl(CMC_LOGO_SRC),
      ]);
      const doc = await generarDeduccionesPdf(filasExportadas(data), pestanaDef.rotulo, logo);
      doc.save("deducciones.pdf");
      if (data.length > 3000) {
        notify(`El PDF tiene ${data.length.toLocaleString("es-AR")} renglones: para listados así de largos conviene el Excel o filtrar antes.`, "info");
      }
    } catch (e) {
      notify(getErrorMessage(e, "No se pudo exportar a PDF."), "error");
    }
  };

  // ── Cobros de una deducción ─────────────────────────────────────────
  const abrirCobros = async (r: DeduccionHistorialItem) => {
    setCobrosDe(r);
    setCobros(null);
    setCobrosError(null);
    try {
      setCobros(await fetchCobrosDeduccion(r.id));
    } catch (e: any) {
      setCobrosError(getErrorMessage(e, "No se pudieron cargar los cobros."));
    }
  };

  // ── Menú de una fila ────────────────────────────────────────────────
  const itemsMenu = (r: DeduccionHistorialItem) => {
    const cerrar = () => setMenu(null);
    const opcion = (rotulo: string, onClick: () => void, extra?: { disabled?: boolean; peligro?: boolean }) => (
      <MenuItem
        key={rotulo}
        disabled={extra?.disabled}
        sx={extra?.peligro ? { color: paleta.dangerRed } : undefined}
        onClick={() => { cerrar(); onClick(); }}
      >
        {rotulo}
      </MenuItem>
    );
    const verCobros = Number(r.monto_aplicado ?? 0) > 0 ? [opcion("Ver cobros", () => abrirCobros(r))] : [];
    if (esPendiente(r)) {
      return [
        ...verCobros,
        opcion("Agregar al pago", () => onChangeEstado(r, "en_pago"), { disabled: !hasOpenPago }),
        opcion("Pagar en caja", () => irAlCobroEnCaja(r)),
        opcion("Editar monto", () => openEdit(r)),
        opcion("Eliminar", () => onDelete(r), { peligro: true }),
      ];
    }
    if (r.estado === "en_pago") {
      return [
        ...verCobros,
        opcion("Quitar del pago", () => onChangeEstado(r, "pendiente")),
        opcion("Editar monto", () => openEdit(r)),
        opcion("Eliminar", () => onDelete(r), { peligro: true }),
      ];
    }
    if (r.estado === "aplicado") {
      return [
        ...verCobros,
        opcion("Cancelar cobro", () => onChangeEstado(r, "pendiente")),
        opcion("Eliminar", () => onDelete(r), { peligro: true }),
      ];
    }
    return [];
  };

  const ocupadoEdit = editTarget ? workingId === editTarget.id : false;
  const ocupadoCancel = cancelTarget ? workingId === cancelTarget.id : false;
  const desdeFila = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const hastaFila = Math.min(page * PAGE_SIZE, total);
  const conceptosVisibles = resumen?.conceptos.slice(0, 6) ?? [];
  const conceptosOcultos = (resumen?.conceptos.length ?? 0) - conceptosVisibles.length;

  return (
    <div className={lq.pagina}>
      <Franja titulo="Deducciones" icono={Wallet} />

      <div className={s.encabezado}>
        <p className={s.contexto}>
          {pago ? (
            <>Cuotas, aportes y deudas de cada médico. Lo que agregues entra al pago abierto, <strong>{monthLabel(pago.mes, pago.anio)}</strong>.</>
          ) : (
            <>Cuotas, aportes y deudas de cada médico. No hay un pago abierto: las deducciones quedan pendientes hasta que se abra uno.</>
          )}
        </p>
        <div className={lq.barra}>
          <BotonDescarga formato="pdf" onClick={exportPdf} />
          <BotonDescarga formato="excel" onClick={exportExcel} />
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate("/panel/deducciones/nueva")}
            leftIcon={<Plus size={18} aria-hidden="true" />}
          >
            Nueva deducción
          </Button>
        </div>
      </div>

      <Filtros className={s.filtros}>
        <div className={`${lq.campo} ${filtroAncho}`}>
          <span className={lq.rotulo}>Médico</span>
          <AppSearchSelect
            options={medicoOptions}
            value={medicoId}
            onChange={(id) => cambiarFiltro(setMedicoId)(id as number | null)}
            onQueryChange={(q) => void searchMedicos(q)}
            loading={medicosLoading}
          />
          <CuitSocio medicoId={medicoId} />
        </div>
        <div className={`${lq.campo} ${filtroAncho}`}>
          <span className={lq.rotulo}>Concepto</span>
          <AppSearchSelect
            ordenar
            ordenPorCodigo
            options={descuentoOptions}
            value={conceptoId}
            onChange={(id) => cambiarFiltro(setConceptoId)(id as number | null)}
          />
        </div>
        <div className={lq.campo}>
          <span className={lq.rotulo}>Desde</span>
          <SelectorMes value={desde} onChange={cambiarFiltro(setDesde)} />
        </div>
        <div className={lq.campo}>
          <span className={lq.rotulo}>Hasta</span>
          <SelectorMes value={hasta} onChange={cambiarFiltro(setHasta)} />
        </div>
        {hayFiltros && (
          <div className={`${lq.campo} ${s.campoLimpiar}`}>
            {/* Un rótulo vacío, para que el botón quede a la altura de los campos. */}
            <span className={lq.rotulo} aria-hidden="true">&nbsp;</span>
            <BotonPlano type="button" className={s.limpiar} onClick={limpiarFiltros}>Limpiar</BotonPlano>
          </div>
        )}
      </Filtros>

      {error && <div className={lq.error} role="alert">{error}</div>}

      <div className={s.cuerpo}>
        <section className={s.lista} aria-label="Deducciones">
          <div className={s.listaCabeza}>
            <div className={s.pestanas} role="tablist" aria-label="Estado">
              {PESTANAS.map((p) => (
                <BotonPlano
                  key={p.key}
                  type="button"
                  role="tab"
                  aria-selected={pestana === p.key}
                  className={`${s.pestana} ${pestana === p.key ? s.pestanaActiva : ""}`}
                  onClick={() => cambiarFiltro(setPestana)(p.key)}
                >
                  {p.rotulo} <small>{cuentaDe(p).toLocaleString("es-AR")}</small>
                </BotonPlano>
              ))}
            </div>
            {pestana === "pendientes" && (
              <label className={s.soloPago}>
                <input type="checkbox" checked={soloEnPago} onChange={(e) => cambiarFiltro(setSoloEnPago)(e.target.checked)} />
                Solo médicos del pago abierto
              </label>
            )}
          </div>

          <div className={`${s.tablaCaja} ${loading && items.length > 0 ? s.tablaVieja : ""}`}>
            {loading && items.length === 0 ? (
              <div className={lq.cargando}>
                <Loader2 size={18} className={lq.gira} aria-hidden="true" /> Cargando deducciones…
              </div>
            ) : items.length === 0 ? (
              <div className={s.vacioTabla}>Sin deducciones para los filtros actuales.</div>
            ) : (
              <Tabla>
                <thead>
                  <tr>
                    <th className={s.celdaCheck}>
                      <input
                        type="checkbox"
                        checked={todasMarcadas}
                        ref={(el) => { if (el) el.indeterminate = algunaMarcada && !todasMarcadas; }}
                        onChange={alternarTodas}
                        aria-label="Seleccionar o soltar todas las de esta página"
                      />
                    </th>
                    <th>Médico</th>
                    <th>Concepto</th>
                    <th>Período</th>
                    <th>{pestana === "aplicadas" ? "Último cobro" : "Creada"}</th>
                    <th>{pestana === "aplicadas" ? "Cobrado" : "Saldo"}</th>
                    <th aria-label="Acciones" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => {
                    const marcada = seleccion.has(r.id);
                    const trabajando = workingId === r.id;
                    const detalle =
                      r.origen === "manual"
                        ? `Cuota ${etiquetaCuota(r)}`
                        : r.paga_por_caja
                          ? "Cobra en caja"
                          : "Automática";
                    return (
                      <tr key={r.id} className={`${marcada ? s.filaSeleccionada : ""} ${trabajando ? lq.filaOcupada : ""}`}>
                        <td className={s.celdaCheck}>
                          <input
                            type="checkbox"
                            checked={marcada}
                            disabled={r.estado === "eliminado"}
                            onChange={() => alternarFila(r)}
                            aria-label={`Seleccionar la deducción de ${r.medico_nombre}`}
                          />
                        </td>
                        <td>{r.medico_nombre}</td>
                        <td>
                          <span className={s.celdaDoble}>
                            {conceptoDe(r)}
                            <small>{detalle}</small>
                          </span>
                        </td>
                        <td>
                          {monthLabel(r.mes_periodo, r.anio_periodo)}
                          {r.estado === "vencida" && <span className={s.etiquetaVencida}>Vencida</span>}
                        </td>
                        <td>
                          {(() => {
                            const f = fechaDe(r, pestana);
                            return f ? (
                              <span className={s.celdaDoble}>
                                {f.fecha}
                                <small>{f.hora}</small>
                              </span>
                            ) : (
                              <span className={lq.tenue}>—</span>
                            );
                          })()}
                        </td>
                        <td className={s.celdaMonto}>
                          {pestana === "aplicadas" ? (
                            quedaSaldo(r) ? (
                              <span className={s.celdaDoble}>
                                {formatMoney(montoCobrado(r))}
                                <small>de {formatMoney(r.monto)} · debe {formatMoney(r.saldo_pendiente)}</small>
                              </span>
                            ) : (
                              formatMoney(montoCobrado(r))
                            )
                          ) : cobradaEnParte(r) ? (
                            <span className={s.celdaDoble}>
                              {formatMoney(montoVisible(r))}
                              <small>de {formatMoney(r.monto)}</small>
                            </span>
                          ) : (
                            formatMoney(montoVisible(r))
                          )}
                        </td>
                        <td>
                          {trabajando ? (
                            <Loader2 size={16} className={lq.gira} aria-label="Procesando" />
                          ) : (
                            <BotonPlano
                              type="button"
                              className={lq.botonIcono}
                              aria-label="Más acciones"
                              aria-haspopup="menu"
                              onClick={(e) => setMenu({ ancla: e.currentTarget, fila: r })}
                            >
                              <MoreVertical size={16} />
                            </BotonPlano>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Tabla>
            )}
          </div>

          <div className={s.pie}>
            <span>
              {desdeFila.toLocaleString("es-AR")}–{hastaFila.toLocaleString("es-AR")} de {total.toLocaleString("es-AR")}
              {" · "}Total {formatMoney(montoTotal)}
              {loading && items.length > 0 && " · Actualizando…"}
            </span>
            <nav className={s.pieNav} aria-label="Paginación">
              <BotonPlano type="button" onClick={() => irAPagina(page - 1)} disabled={page <= 1 || loading}>← Anterior</BotonPlano>
              <span>Página {page} de {lastPage.toLocaleString("es-AR")}</span>
              <BotonPlano type="button" onClick={() => irAPagina(page + 1)} disabled={page >= lastPage || loading}>Siguiente →</BotonPlano>
            </nav>
          </div>
        </section>

        <aside className={s.lateral} aria-label="Pago abierto">
          <section className={s.panel}>
            <div className={s.panelCabeza}>
              <div>
                <span className={s.panelRotulo}>Pago abierto</span>
                <h2 className={s.panelTitulo}>{pago ? monthLabel(pago.mes, pago.anio) : "Sin pago abierto"}</h2>
              </div>
              {pago && <span className={`${lq.estado} ${lq.abierto}`}>Abierto</span>}
            </div>

            {pago && resumen ? (
              <>
                <div className={s.datos}>
                  <div className={s.dato}><span>Deducciones en el pago</span><b>{resumen.cantidad.toLocaleString("es-AR")}</b></div>
                  <div className={s.dato}><span>A descontar</span><b>{formatMoney(resumen.total)}</b></div>
                </div>
                <p className={s.nota}>Se descuenta según lo que cobra cada médico. Al cerrar el pago se recalcula todo.</p>
                {conceptosVisibles.length > 0 && (
                  <ul className={s.conceptos}>
                    {conceptosVisibles.map((c) => (
                      <li key={`${c.nro_colegio ?? ""}-${c.nombre}`}>
                        <span>{etiquetaConcepto(c.nro_colegio, c.nombre)} <em>· {c.cantidad.toLocaleString("es-AR")}</em></span>
                        <b>{formatMoney(c.monto)}</b>
                      </li>
                    ))}
                    {conceptosOcultos > 0 && (
                      <li><span><em>y {plural(conceptosOcultos, "concepto más", "conceptos más")}</em></span></li>
                    )}
                  </ul>
                )}
                <Button variant="ghost" size="md" onClick={() => navigate(`/panel/liquidation/${pago.id}`)}>
                  Ver el pago completo →
                </Button>
              </>
            ) : (
              <p className={s.nota}>
                {pago ? "Cargando el detalle del pago…" : "Cuando se abra un pago, acá vas a ver cuánto se va a descontar y de qué conceptos."}
              </p>
            )}
          </section>

          {marcadas.length > 0 ? (
            <section className={s.seleccion} aria-live="polite">
              <div className={s.seleccionCabeza}>
                <b>{plural(marcadas.length, "seleccionada", "seleccionadas")}</b>
                <b>{formatMoney(sumaMarcadas)}</b>
              </div>
              {puedeAgregar && (
                <Button variant="primary" size="md" disabled={loteOcupado} onClick={() => setConfirmarLote("agregar")}>
                  Agregar {marcadas.length} al pago{pago ? ` de ${monthLabel(pago.mes, pago.anio)}` : ""}
                </Button>
              )}
              {puedeQuitar && (
                <Button variant="primary" size="md" disabled={loteOcupado} onClick={() => setConfirmarLote("quitar")}>
                  Quitar {marcadas.length} del pago
                </Button>
              )}
              {!puedeAgregar && !puedeQuitar && (
                <p className={s.nota}>
                  {marcadas.every(esPendiente) && !hasOpenPago
                    ? "No hay un pago abierto al que agregar deducciones."
                    : "Para agregar o quitar del pago, elegí deducciones que estén todas en el mismo estado (pendientes o en el pago)."}
                </p>
              )}
              {puedeCaja && (
                <section ref={bloqueCajaRef} className={s.cajaBloque} aria-label="Pagar en caja">
                  <h3 className={s.cajaTitulo}>Pagar en caja</h3>
                  {medicoCaja == null ? (
                    <div className={lq.alerta}>
                      Elegí cuotas de un solo médico: un cobro en caja es de un médico.
                    </div>
                  ) : (
                    <>
                      <p className={s.nota}>
                        {marcadas[0].medico_nombre} · {plural(marcadas.length, "cuota", "cuotas")}
                      </p>
                      <label className={lq.campo}>
                        <span className={lq.rotulo}>Medio de pago</span>
                        <select
                          className={lq.select}
                          value={medioPago}
                          onChange={(e) => setMedioPago(e.target.value as MedioPago | "")}
                          disabled={cobrandoCaja}
                        >
                          <option value="">Elegí un medio</option>
                          {MEDIOS_PAGO.map((m) => (
                            <option key={m.valor} value={m.valor}>{m.rotulo}</option>
                          ))}
                        </select>
                      </label>
                      <label className={lq.campo}>
                        <span className={lq.rotulo}>Tipo de IVA</span>
                        <select
                          className={lq.select}
                          value={condicionIva}
                          onChange={(e) => cambiarIva(e.target.value)}
                          disabled={cobrandoCaja}
                        >
                          <option value="">Elegí un tipo</option>
                          {CONDICIONES_IVA.map((c) => (
                            <option key={c.valor} value={c.valor}>{c.rotulo}</option>
                          ))}
                        </select>
                        {condicionIva && condicionIva === ivaDelPadron && (
                          <small className={s.cajaAyuda}>Completado con lo del médico. Se puede cambiar.</small>
                        )}
                      </label>
                      <div className={s.cajaDos}>
                        <label className={lq.campo}>
                          <span className={lq.rotulo}>Fecha</span>
                          <input
                            className={lq.input}
                            type="date"
                            value={fechaCobro}
                            max={hoyISO()}
                            onChange={(e) => setFechaCobro(e.target.value)}
                            disabled={cobrandoCaja}
                          />
                        </label>
                        <div className={lq.campo} role="group" aria-label="Tipo de factura">
                          <span className={lq.rotulo}>Factura</span>
                          <div className={s.cajaFactura}>
                            {(["A", "B"] as const).map((t) => (
                              <Button
                                key={t}
                                variant={tipoFactura === t ? "primary" : "ghost"}
                                size="md"
                                aria-pressed={tipoFactura === t}
                                disabled={cobrandoCaja}
                                onClick={() => setTipoFactura(t)}
                              >
                                {t}
                              </Button>
                            ))}
                          </div>
                        </div>
                      </div>
                      {!fechaCajaValida && fechaCobro && (
                        <small className={s.cajaError}>La fecha no puede ser futura.</small>
                      )}
                      <Button variant="primary" size="md" disabled={!cajaCompleta || cobrandoCaja || loteOcupado} onClick={registrarCaja}>
                        {cobrandoCaja ? "Registrando…" : `Registrar pago en caja · ${formatMoney(sumaMarcadas)}`}
                      </Button>
                    </>
                  )}
                </section>
              )}
              <div className={s.seleccionBotones}>
                <Button variant="danger" size="md" disabled={loteOcupado || cobrandoCaja} onClick={() => setConfirmarLote("eliminar")}>
                  Eliminar
                </Button>
              </div>
            </section>
          ) : (
            <p className={s.sinSeleccion}>Marcá deducciones en la lista para agregarlas al pago, cobrarlas en caja o eliminarlas.</p>
          )}
        </aside>
      </div>

      <Menu anchorEl={menu?.ancla ?? null} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {menu ? itemsMenu(menu.fila) : null}
      </Menu>

      {confirmarLote && (
        <Dialogo
          titulo="Confirmar"
          icono={confirmarLote === "eliminar" ? Trash2 : Wallet}
          peligro={confirmarLote === "eliminar"}
          onClose={() => setConfirmarLote(null)}
          acciones={
            <>
              <Button variant="ghost" onClick={() => setConfirmarLote(null)}>Cancelar</Button>
              <Button variant={confirmarLote === "eliminar" ? "danger" : "primary"} onClick={() => ejecutarLote(confirmarLote)}>
                Confirmar
              </Button>
            </>
          }
        >
          <p>{textoConfirmacion(confirmarLote, marcadas.length)}</p>
        </Dialogo>
      )}

      {cobroHecho && (
        <Dialogo
          titulo="Cobro registrado"
          icono={CheckCircle2}
          onClose={() => setCobroHecho(null)}
          acciones={
            <>
              <Button variant="ghost" onClick={() => setCobroHecho(null)}>Cerrar</Button>
              <BotonDescarga formato="pdf" onClick={() => verComprobante(cobroHecho.comprobante.id)}>Abrir comprobante</BotonDescarga>
            </>
          }
        >
          <p>Se generó el comprobante <strong>{nroComprobante(cobroHecho.comprobante.numero)}</strong>.</p>
          <p>{cobroHecho.detalle}</p>
        </Dialogo>
      )}

      {editTarget && (
        <Dialogo
          titulo="Editar deducción"
          icono={Pencil}
          onClose={ocupadoEdit ? undefined : () => setEditTarget(null)}
          acciones={
            <>
              <Button variant="ghost" onClick={() => setEditTarget(null)} disabled={ocupadoEdit}>
                Cancelar
              </Button>
              <Button variant="primary" onClick={saveEditMonto} disabled={ocupadoEdit}>
                Guardar
              </Button>
            </>
          }
        >
          <DialogoDatos
            filas={[
              { rotulo: "Deducción", valor: `#${editTarget.id}` },
              { rotulo: "Médico", valor: editTarget.medico_nombre },
              { rotulo: "Concepto", valor: conceptoDe(editTarget) },
            ]}
          />
          <DialogoCampo rotulo="Monto" htmlFor="ded-monto">
            <input
              id="ded-monto"
              type="number"
              min="0.01"
              step="0.01"
              value={editMonto}
              onChange={(e) => setEditMonto(e.target.value)}
            />
          </DialogoCampo>
          <label className={lq.casilla}>
            <input
              type="checkbox"
              checked={editPagaPorCaja}
              onChange={(e) => setEditPagaPorCaja(e.target.checked)}
            />
            Abona por caja
          </label>
        </Dialogo>
      )}

      {cancelTarget && (
        <Dialogo
          titulo={cancelTarget.origen === "automatico" ? "Eliminar deducción" : "Cancelar deducción"}
          icono={Trash2}
          peligro
          onClose={ocupadoCancel ? undefined : () => setCancelTarget(null)}
          acciones={
            <>
              <Button variant="ghost" onClick={() => setCancelTarget(null)} disabled={ocupadoCancel}>
                Volver
              </Button>
              <Button variant="danger" onClick={confirmDelete} disabled={ocupadoCancel}>
                {ocupadoCancel
                  ? "Procesando…"
                  : cancelTarget.origen === "automatico"
                    ? "Eliminar"
                    : "Cancelar deducción"}
              </Button>
            </>
          }
        >
          <p>
            ¿Confirmás {cancelTarget.origen === "automatico" ? "eliminar" : "cancelar"} la deducción{" "}
            <strong>#{cancelTarget.id}</strong>?
          </p>
          <DialogoDatos
            filas={[
              { rotulo: "Médico", valor: cancelTarget.medico_nombre },
              { rotulo: "Concepto", valor: conceptoDe(cancelTarget) },
              { rotulo: "Monto", valor: formatMoney(montoVisible(cancelTarget)) },
              { rotulo: "Período", valor: monthLabel(cancelTarget.mes_periodo, cancelTarget.anio_periodo) },
            ]}
          />
          {cancelError && <DialogoAviso tono="peligro">{cancelError}</DialogoAviso>}
        </Dialogo>
      )}

      {cobrosDe && (
        <Dialogo
          titulo="Cobros de la deducción"
          icono={Wallet}
          onClose={() => setCobrosDe(null)}
          acciones={<Button variant="ghost" onClick={() => setCobrosDe(null)}>Cerrar</Button>}
        >
          <DialogoDatos
            filas={[
              { rotulo: "Médico", valor: cobrosDe.medico_nombre },
              { rotulo: "Concepto", valor: conceptoDe(cobrosDe) },
              { rotulo: "Período", valor: monthLabel(cobrosDe.mes_periodo, cobrosDe.anio_periodo) },
              { rotulo: "Importe de la cuota", valor: formatMoney(cobrosDe.monto) },
              { rotulo: "Cobrado", valor: formatMoney(montoCobrado(cobrosDe)) },
              { rotulo: "Debe", valor: formatMoney(Math.max(Number(cobrosDe.saldo_pendiente ?? 0), 0)) },
            ]}
          />
          {cobrosError && <DialogoAviso tono="peligro">{cobrosError}</DialogoAviso>}
          {!cobros && !cobrosError && <Cargando />}
          {cobros && cobros.length === 0 && <p>Todavía no tiene cobros.</p>}
          {cobros && cobros.length > 0 && (
            <Tabla className={s.table}>
              <thead>
                <tr>
                  <th>Cobro</th>
                  <th>Fecha</th>
                  <th style={{ textAlign: "right" }}>Importe</th>
                </tr>
              </thead>
              <tbody>
                {cobros.map((c) => {
                  const f = partesFecha(c.fecha);
                  const conDatos = c.tipo === "caja" && Boolean(c.medio_pago);
                  return (
                    <tr key={c.id} style={{ cursor: "default" }}>
                      <td>
                        {c.tipo === "caja" ? (
                          <span className={s.celdaDoble}>
                            {c.descripcion}
                            <small>
                              {conDatos
                                ? `${rotuloMedioPago(c.medio_pago)} · ${rotuloCondicionIva(c.condicion_iva)} · Factura ${c.tipo_factura}`
                                : "Sin datos del cobro"}
                            </small>
                          </span>
                        ) : (
                          c.descripcion
                        )}
                      </td>
                      <td>
                        {c.tipo === "caja" && c.fecha_cobro
                          ? c.fecha_cobro.split("-").reverse().join("/")
                          : f ? `${f.fecha} ${f.hora}` : <span className={lq.tenue}>—</span>}
                      </td>
                      <td className={s.celdaMonto}>{formatMoney(c.aplicado)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabla>
          )}
        </Dialogo>
      )}
    </div>
  );
};

export default DeduccionesList;
