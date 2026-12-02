"use client";

import type React from "react";
import { useEffect, useMemo, useState, useRef } from "react";
import styles from "./UsersList.module.scss";
import { listarSocios, type MedicoRow } from "./usersList.api";
import { Building2, HeartHandshake, ShieldCheck, SlidersHorizontal, UserCheck, UserX, Users } from "lucide-react";
import Button from "@/app/components/ui/Button/Button";
import Franja, { Solapa } from "@/app/components/layout/Franja/Franja";
import Modal from "@/app/components/ui/Modal/Modal";
import FilterModal from "@/app/pages/UsersList/components/FilterModal/FilterModal";
import { useNavigate } from "react-router-dom";
import type { FilterSelection, MissingFieldKey } from "../../types/filters";
import { initialFilters } from "../../types/filters";
import { mapUIToQuery } from "./medicosExport";
import { getEspecialidadNameById } from "@/app/shared/lib/especialidadesCatalog";

import { useMedicosExport } from "./useMedicosExport";
import { useEspecialidades } from "@/app/pages/UsersList/components/FilterModal/useEspecialidades";

import LogoCMCUrl from "../../assets/logoCMC.png";
import SearchField from "@/app/components/ui/SearchField/SearchField";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import BotonVer from "@/app/components/ui/BotonVer/BotonVer";
import Paginador from "@/app/components/ui/Paginador/Paginador";
import { comoErrorApi } from "@/app/shared/lib/httpErrors";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import Segmentos from "@/app/components/ui/Segmentos/Segmentos";
import { formatoNumero } from "@/app/shared/lib/formatos";

function normalizeBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const t = v.trim().toUpperCase();
    return ["1", "S", "SI", "TRUE", "T", "Y", "YES"].includes(t);
  }
  return false;
}

function normalizeText(v: unknown): string {
  return String(v ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function isEmptyValue(v: unknown): boolean {
  if (v === null || typeof v === "undefined") return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function pickFirst(row: MedicoRow, keys: string[]): unknown {
  for (const k of keys) {
    const v = row?.[k];
    if (!isEmptyValue(v)) return v;
  }
  return "";
}

function isActiveRow(row: any): boolean {
  if (typeof (row as any)?.activo !== "undefined") return Boolean(Number((row as any).activo));
  return (row as any)?.estado_cuenta === "activo";
}

function normalizeAdherente(row: MedicoRow): boolean | null {
  const raw = row?.adherente ?? row?.ES_ADHERENTE ?? row?.es_adherente;
  if (raw === null || typeof raw === "undefined" || raw === "") return null;
  return normalizeBool(raw);
}

// Especialidades para la columna: resuelve nro_especialidad -> nombre y OMITE los códigos que no tienen nombre en el catálogo (p. ej. el 420 genérico).
function pickEspecialidadNames(row: MedicoRow): string {
  const nroKeys = [
    "nro_especialidad",
    "nro_especialidad2",
    "nro_especialidad3",
    "nro_especialidad4",
    "nro_especialidad5",
    "nro_especialidad6",
  ];
  const names: string[] = [];
  const seen = new Set<string>();
  for (const k of nroKeys) {
    const v = row?.[k];
    if (!v || v === 0 || v === "0") continue;
    const name = getEspecialidadNameById(v);
    if (!name) continue; // sin nombre en catálogo -> no mostrar el número
    const key = name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names.join(", ");
}

/** Un valor de la API para mostrarlo: texto o número, nada más. */
const escalar = (v: unknown): string | number | null =>
  typeof v === "string" || typeof v === "number" ? v : null;

function toUserRow(m: MedicoRow) {
  const status = isActiveRow(m) ? "activo" : "inactivo";
  const a = normalizeAdherente(m);
  const os = String(m?.obra_social ?? m?.OBRA_SOCIAL ?? "").trim();
//"telefono_consulta", "TELEFONO_CONSULTA", "tel_consulta", "TEL_CONSULTA"
  return {
    id: escalar(m?.id ?? m?.ID),
    nro_socio: escalar(m?.nro_socio ?? m?.NRO_SOCIO),
    name: String(m?.nombre ?? m?.NOMBRE ?? "—"),
    especialidad: pickEspecialidadNames(m) || "—",
    phone: String(m?.telefono_consulta ?? m?.TELEFONO_CONSULTA ?? m?.tel_consulta ?? m.TEL_CONSULTA ?? "—"),
    joinDate: escalar(m?.fecha_ingreso ?? m?.FECHA_INGRESO ?? m?.joinDate),
    status,
    matriculaProv: String(m?.MATRICULA_PROV ?? m?.matricula_prov ?? "—"),
    adherente: a,
    obraSocial: os ? os : "—",
  };
}

/* ================================ Especialidades múltiples - Lee especialidad1..especialidadN - Dedup - Quita "médico" si hay otras ================================ */
function splitTokens(v: unknown): string[] {
  if (isEmptyValue(v)) return [];
  if (Array.isArray(v)) return v.map((x) => String(x ?? "").trim()).filter(Boolean);
  if (typeof v === "string") {
    const s = v.trim();
    if (!s) return [];
    return s.split(/[,;|]/g).map((x) => x.trim()).filter(Boolean);
  }
  return [String(v).trim()].filter(Boolean);
}

function collectEspecialidadColumns(row: MedicoRow, max = 12): unknown[] {
  const out: unknown[] = [];
  const pushKey = (k: string) => {
    const v = row?.[k];
    if (!isEmptyValue(v)) out.push(v);
  };

  for (let i = 1; i <= max; i++) {
    // especialidad1 / ESPECIALIDAD1
    pushKey(`especialidad${i}`);
    pushKey(`ESPECIALIDAD${i}`);

    // especialidad_1 / ESPECIALIDAD_1
    pushKey(`especialidad_${i}`);
    pushKey(`ESPECIALIDAD_${i}`);

    // especialidad1_nombre / ESPECIALIDAD1_NOMBRE
    pushKey(`especialidad${i}_nombre`);
    pushKey(`ESPECIALIDAD${i}_NOMBRE`);

    // especialidad_1_nombre / ESPECIALIDAD_1_NOMBRE
    pushKey(`especialidad_${i}_nombre`);
    pushKey(`ESPECIALIDAD_${i}_NOMBRE`);
  }

  return out;
}

function getEspecialidadesTokens(row: MedicoRow): string[] {
  const tokensRaw: string[] = [];

  // 1) columnas especialidad1..N (tu caso real)
  const cols = collectEspecialidadColumns(row, 12);
  for (const v of cols) tokensRaw.push(...splitTokens(v));

  // 2) compat: si backend manda "ESPECIALIDADES" como string/array
  const rawCombined =
    row?.ESPECIALIDADES ??
    row?.especialidades ??
    row?.ESPECIALIDAD ??
    row?.especialidad ??
    row?.ESPECIALIDAD_NOMBRE ??
    row?.especialidad_nombre ??
    null;

  for (const v of splitTokens(rawCombined)) tokensRaw.push(v);

  // limpiar + dedup
  const seen = new Set<string>();
  const out: string[] = [];

  for (const t0 of tokensRaw) {
    const t = String(t0 ?? "").trim();
    if (!t) continue;
    if (t === "0") continue;

    const n = normalizeText(t);
    if (!n) continue;

    // NO queremos que "Sin especialidad" cuente como especialidad
    if (n === "sin especialidad" || n === "sinespecialidad") continue;

    if (seen.has(n)) continue;
    seen.add(n);
    out.push(t);
  }

  // regla: si hay más de 1 y existe "médico", se elimina
  const hasMedico = out.some((x) => normalizeText(x) === "medico");
  if (hasMedico && out.length > 1) {
    return out.filter((x) => normalizeText(x) !== "medico");
  }

  return out;
}

function matchEspecialidad(row: MedicoRow, selected: string): boolean {
  if (!selected) return true;

  // Cuando viene "id:X" del selector, comparar directamente contra nro_especialidad
  if (selected.startsWith("id:")) {
    const numId = Number(selected.slice(3));
    if (!isNaN(numId) && numId > 0) {
      const nroKeys = [
        "nro_especialidad",
        "nro_especialidad2",
        "nro_especialidad3",
        "nro_especialidad4",
        "nro_especialidad5",
        "nro_especialidad6",
      ];
      return nroKeys.some((k) => Number(row?.[k]) === numId);
    }
    return false;
  }

  // Fallback texto libre
  const sel = normalizeText(selected);
  const tokens = getEspecialidadesTokens(row);

  return tokens.some((t) => {
    const nt = normalizeText(t);
    return nt === sel || nt.includes(sel) || sel.includes(nt);
  });
}

/* ================================ Fechas + vencimientos ================================ */
function parseDateAny(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;

  if (typeof v === "number") {
    const ms = v < 10_000_000_000 ? v * 1000 : v;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }

  const s = String(v).trim();
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const dd = Number(m[1]);
    const mm = Number(m[2]) - 1;
    const yy = Number(m[3]);
    const d = new Date(yy, mm, dd);
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function inRange(d: Date, from?: Date | null, to?: Date | null): boolean {
  const t = d.getTime();
  if (from && t < from.getTime()) return false;
  if (to && t > to.getTime()) return false;
  return true;
}

const VENC_KEYS = {
  malapraxis: [
    "vencimiento_malapraxis",  // nombre real de la API
    "VENCIMIENTO_MALAPRAXIS",
    "malapraxis_vencimiento",
    "malapraxis_vto",
    "vto_malapraxis",
    "fecha_venc_malapraxis",
    "MALAPRAXIS_VENCIMIENTO",
    "MALAPRAXIS_VTO",
    "VTO_MALAPRAXIS",
  ],
  anssal: [
    "vencimiento_anssal",      // nombre real de la API
    "VENCIMIENTO_ANSSAL",
    "anssal_vencimiento",
    "anssal_vto",
    "vto_anssal",
    "fecha_venc_anssal",
    "ANSSAL_VENCIMIENTO",
    "ANSSAL_VTO",
    "VTO_ANSSAL",
  ],
  cobertura: [
    "vencimiento_cobertura",   // nombre real de la API
    "VENCIMIENTO_COBERTURA",
    "cobertura_vencimiento",
    "cobertura_vto",
    "vto_cobertura",
    "fecha_venc_cobertura",
    "COBERTURA_VENCIMIENTO",
    "COBERTURA_VTO",
    "VTO_COBERTURA",
  ],
} as const;

function getVencDate(row: MedicoRow, kind: keyof typeof VENC_KEYS): Date | null {
  const raw = pickFirst(row, [...VENC_KEYS[kind]]);
  return parseDateAny(raw);
}

/* ================================ Faltantes ================================ */
const MISSING_FIELD_KEYS: Record<MissingFieldKey, string[]> = {
  telefono_consulta: ["telefono_consulta", "TELEFONO_CONSULTA", "tel_consulta", "TEL_CONSULTA"],
  domicilio_consulta: ["domicilio_consulta", "DOMICILIO_CONSULTA"],
  mail_particular: ["mail_particular", "MAIL_PARTICULAR", "email", "EMAIL"],
  tele_particular: ["tele_particular", "TELE_PARTICULAR", "telefono", "TELEFONO"],
  celular_particular: ["celular_particular", "CELULAR_PARTICULAR", "celular", "CELULAR"],
  matricula_prov: ["matricula_prov", "MATRICULA_PROV"],
  matricula_nac: ["matricula_nac", "MATRICULA_NAC"],
  provincia: ["provincia", "PROVINCIA"],
  categoria: ["categoria", "CATEGORIA"],

  // incluimos variantes, pero igual la lógica principal está en getEspecialidadesTokens()
  especialidad: [
    "especialidad",
    "ESPECIALIDAD",
    "especialidades",
    "ESPECIALIDADES",
    "especialidad1",
    "especialidad2",
    "especialidad3",
    "ESPECIALIDAD1",
    "ESPECIALIDAD2",
    "ESPECIALIDAD3",
  ],

  condicion_impositiva: ["condicion_impositiva", "CONDICION_IMPOSITIVA", "condicionImpositiva"],
  malapraxis: ["MALAPRAXIS", "malapraxis", "MALAPRAXIS_EMPRESA", "malapraxis_empresa"],
};

function isMissingField(row: MedicoRow, field: MissingFieldKey): boolean {
  if (field === "especialidad") {
    // Chequear tokens por nombre
    if (getEspecialidadesTokens(row).length > 0) return false;
    // También chequear campos nro_especialidad numéricos (formato API)
    const nroKeys = [
      "nro_especialidad",
      "nro_especialidad2",
      "nro_especialidad3",
      "nro_especialidad4",
      "nro_especialidad5",
      "nro_especialidad6",
    ];
    return !nroKeys.some((k) => {
      const v = row?.[k];
      return v !== null && v !== undefined && v !== 0 && v !== "0" && v !== "";
    });
  }
  const raw = pickFirst(row, MISSING_FIELD_KEYS[field]);
  return isEmptyValue(raw);
}

/* ================================ Aplica filtros (tabla) ================================ */
function applyMedicosFilters(rows: MedicoRow[], filters: FilterSelection): MedicoRow[] {
  const o = filters.otros;
  const v = filters.vencimientos;

  const today = startOfDay(new Date());

  const fromIngreso = o.fechaIngresoDesde ? parseDateAny(o.fechaIngresoDesde) : null;
  const toIngreso = o.fechaIngresoHasta ? parseDateAny(o.fechaIngresoHasta) : null;

  const recibidoRaw = o.fechaRecibido ? parseDateAny(o.fechaRecibido) : null;
  const recibido = recibidoRaw ? startOfDay(recibidoRaw) : null;

  const fromVto = v.fechaDesde ? parseDateAny(v.fechaDesde) : null;
  const toVtoByDate = v.fechaHasta ? parseDateAny(v.fechaHasta) : null;
  const toVto = v.dias > 0 ? addDays(today, v.dias) : toVtoByDate;

  const wantAnyVencCheckbox =
    v.malapraxisVencida ||
    v.malapraxisPorVencer ||
    v.anssalVencido ||
    v.anssalPorVencer ||
    v.coberturaVencida ||
    v.coberturaPorVencer;

  const wantsAnyVtoWindow = Boolean(v.fechaDesde || v.fechaHasta || v.dias > 0);

  const sexoNorm = normalizeText(o.sexo);
  const provNorm = normalizeText(o.provincia);
  const catNorm = normalizeText(o.categoria);
  const ciNorm = normalizeText(o.condicionImpositiva);

  return rows.filter((row) => {
    // faltantes
    if (filters.faltantes?.enabled) {
      const missing = isMissingField(row, filters.faltantes.field);
      if (filters.faltantes.mode === "missing" && !missing) return false;
      if (filters.faltantes.mode === "present" && missing) return false;
    }

    // cuit (partial match, normalized)
    if (o.cuit) {
      const cuit = normalizeText(pickFirst(row, ["cuit", "CUIT", "cuil", "CUIL"]));
      if (!cuit.includes(normalizeText(o.cuit))) return false;
    }

    // tiene_malapraxis
    if (o.tieneMalapraxis === "true") {
      const mp = String(pickFirst(row, ["malapraxis", "MALAPRAXIS"]) ?? "").trim();
      if (mp === "" || mp.toUpperCase() === "A") return false;
    }
    if (o.tieneMalapraxis === "false") {
      const mp = String(pickFirst(row, ["malapraxis", "MALAPRAXIS"]) ?? "").trim();
      if (mp !== "" && mp.toUpperCase() !== "A") return false;
    }

    if (o.sexo) {
      const sx = normalizeText(pickFirst(row, ["sexo", "SEXO"]));
      if (sx !== sexoNorm) return false;
    }

    if (o.provincia) {
      const pv = normalizeText(pickFirst(row, ["provincia", "PROVINCIA"]));
      if (!pv.includes(provNorm)) return false;
    }

    if (o.categoria) {
      const cat = normalizeText(pickFirst(row, ["categoria", "CATEGORIA"]));
      if (cat !== catNorm) return false;
    }

    if (o.condicionImpositiva) {
      const ci = normalizeText(
        pickFirst(row, ["condicion_impositiva", "CONDICION_IMPOSITIVA", "condicionImpositiva"])
      );
      if (ci !== ciNorm) return false;
    }

    // filtro por especialidad contra TODAS las especialidades del médico
    if (o.especialidad && !matchEspecialidad(row, o.especialidad)) return false;

    if (o.estado === "activo" && !isActiveRow(row)) return false;
    if (o.estado === "inactivo" && isActiveRow(row)) return false;

    if (o.adherente) {
      const adh = normalizeAdherente(row);
      if (o.adherente === "si" && adh !== true) return false;
      if (o.adherente === "no" && adh !== false) return false;
    }

    if (o.fechaIngresoDesde || o.fechaIngresoHasta) {
      const rawIng = pickFirst(row, ["fecha_ingreso", "FECHA_INGRESO", "fechaIngreso", "FECHAINGRESO"]);
      const dIng = parseDateAny(rawIng);
      if (!dIng) return false;
      if (!inRange(startOfDay(dIng), fromIngreso, toIngreso)) return false;
    }

    if (o.fechaRecibido) {
      const dRec = parseDateAny(pickFirst(row, ["fecha_recibido", "FECHA_RECIBIDO", "fechaRecibido", "FECHARECIBIDO"]));
      if (!dRec || startOfDay(dRec).getTime() !== recibido?.getTime()) return false;
    }

    if (wantAnyVencCheckbox || wantsAnyVtoWindow) {
      const evalVenc = (d: Date | null, wantExpired: boolean, wantSoon: boolean) => {
        if (!d) return false;
        const sd = startOfDay(d);
        const expired = sd.getTime() < today.getTime();

        const windowFrom = fromVto ?? today;
        const windowTo = toVto ?? null;

        const inWindow = windowTo ? inRange(sd, windowFrom, windowTo) : inRange(sd, windowFrom, null);

        const okExpired = wantExpired ? (wantsAnyVtoWindow ? inWindow : expired) : false;
        const okSoon = wantSoon ? (!expired && inWindow) : false;

        return okExpired || okSoon;
      };

      const mp = getVencDate(row, "malapraxis");
      const an = getVencDate(row, "anssal");
      const cb = getVencDate(row, "cobertura");

      const matchesByCheckbox =
        evalVenc(mp, v.malapraxisVencida, v.malapraxisPorVencer) ||
        evalVenc(an, v.anssalVencido, v.anssalPorVencer) ||
        evalVenc(cb, v.coberturaVencida, v.coberturaPorVencer);

      if (wantAnyVencCheckbox) {
        if (!matchesByCheckbox) return false;
      } else if (wantsAnyVtoWindow) {
        const windowFrom = fromVto ?? today;
        const windowTo = toVto ?? null;

        const anyInWindow =
          (mp && (windowTo ? inRange(startOfDay(mp), windowFrom, windowTo) : inRange(startOfDay(mp), windowFrom, null))) ||
          (an && (windowTo ? inRange(startOfDay(an), windowFrom, windowTo) : inRange(startOfDay(an), windowFrom, null))) ||
          (cb && (windowTo ? inRange(startOfDay(cb), windowFrom, windowTo) : inRange(startOfDay(cb), windowFrom, null)));

        if (!anyInWindow) return false;
      }
    }

    return true;
  });
}

const PAGE_SIZE = 50;

type TabSocios = "activos" | "inactivos" | "adherentes" | "organizaciones";

const TABS_SOCIOS: { id: TabSocios; titulo: string; icono: typeof Users }[] = [
  { id: "activos", titulo: "Activos", icono: UserCheck },
  { id: "inactivos", titulo: "Inactivos", icono: UserX },
  { id: "adherentes", titulo: "Adherentes", icono: HeartHandshake },
  { id: "organizaciones", titulo: "Organizaciones", icono: Building2 },
];

// Lo que cada solapa le pide al servidor: `/api/medicos/all` ya filtra por estas columnas.
const PARAMS_TAB: Record<TabSocios, Record<string, string>> = {
  activos: { estado: "activos" },
  inactivos: { estado: "inactivos" },
  adherentes: { adherente: "1" },
  organizaciones: { es_organizacion: "1" },
};

// Sólo en «Activos»: «facturan» son los que facturaron al menos una vez en los últimos 12 meses.
const OPCIONES_FACTURACION = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "facturan", rotulo: "Facturan" },
] as const;

type Facturacion = (typeof OPCIONES_FACTURACION)[number]["valor"];

const UsersList: React.FC = () => {
  const [rawUsers, setRawUsers] = useState<MedicoRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [initialized, setInitialized] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<TabSocios>("activos");
  const [facturacion, setFacturacion] = useState<Facturacion>("todos");
  const soloFacturan = tab === "activos" && facturacion === "facturan";
  const [isLastPage, setIsLastPage] = useState(false);
  const [total, setTotal] = useState<number | undefined>(undefined);
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const { exportLoading, exportError, setExportError, onExportWithFilters } = useMedicosExport();

  // Carga el catálogo de especialidades (id -> nombre) para la columna Especialidad.
  const { especialidades } = useEspecialidades();

  // draft: lo que hay en el modal (no aplicado todavía)
  const [filters, setFilters] = useState<FilterSelection>(initialFilters);
  // committed: lo que se envió al servidor al clickear "Filtrar"
  const [committedFilters, setCommittedFilters] = useState<FilterSelection>(initialFilters);

  // Cache del logo en File: se pide recién al exportar, una sola vez.
  const logoFilePromiseRef = useRef<Promise<File | null> | null>(null);
  const getFixedLogoFile = async (): Promise<File | null> => {
    if (logoFilePromiseRef.current) return logoFilePromiseRef.current;

    logoFilePromiseRef.current = (async () => {
      try {
        const res = await fetch(LogoCMCUrl);
        const blob = await res.blob();
        const type = blob.type || "image/png";
        const ext = type.includes("png") ? "png" : type.includes("jpeg") || type.includes("jpg") ? "jpg" : "img";
        return new File([blob], `logo.${ext}`, { type });
      } catch {
        return null;
      }
    })();

    return logoFilePromiseRef.current;
  };

  function handleApplyFilters() {
    setPage(0);
    setCommittedFilters(filters);
    setIsExportOpen(false);
  }

  const resetFilters = () => {
    setFilters(initialFilters);
    setCommittedFilters(initialFilters);
    setPage(0);
    setExportError(null);
  };

  // --------- Fetch server-side: se dispara al cambiar committedFilters, searchTerm o page ----------
  const debounceRef = useRef<number | null>(null);
  useEffect(() => {
    let cancelled = false;

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      if (cancelled) return;

      setLoading(true);
      setError(null);

      const q = searchTerm.trim();
      const filterParams = mapUIToQuery(committedFilters);
      const params: Record<string, unknown> = {
        ...filterParams,
        ...PARAMS_TAB[tab],
        ...(soloFacturan && { facturan: "1" }),
        skip: page * PAGE_SIZE,
        limit: PAGE_SIZE,
      };
      if (q.length >= 2) params.q = q;

      try {
        const { data, totalCount } = await listarSocios(params);
        if (cancelled) return;
        const rows: MedicoRow[] = Array.isArray(data) ? data : [];
        setRawUsers(rows);
        setTotal(totalCount);
        setIsLastPage(rows.length < PAGE_SIZE);
        setInitialized(true);
      } catch (err) {
        const error = comoErrorApi(err);
        if (cancelled) return;
        setError(error?.message || "Error al cargar los datos");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [committedFilters, searchTerm, page, tab, soloFacturan]);

  // El servidor ya aplica la mayoría de los filtros; client-only: adherente, tieneMalapraxis (belt-and-suspenders)
  const filteredUsers = useMemo(() => {
    return applyMedicosFilters(rawUsers, committedFilters).map(toUserRow);
    // especialidades en deps: recalcula los nombres cuando el catálogo termina de cargar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawUsers, committedFilters, especialidades]);

  // Estos filtros se aplican sólo en pantalla: con ellos el total del servidor no es el del listado.
  const { otros, vencimientos, faltantes } = committedFilters;
  const totalConfiable =
    !faltantes?.enabled && !otros.cuit && !otros.adherente &&
    !vencimientos.dias && !vencimientos.fechaDesde && !vencimientos.fechaHasta &&
    filteredUsers.length === rawUsers.length;

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearchTerm(e.target.value);
    setPage(0);
  }

  async function handleExportWithFilters(format: "xlsx" | "csv" | "pdf", _ignoredLogo: File | null) {
    if (!filters.columns || filters.columns.length === 0) {
      setExportError("Seleccioná al menos una columna");
      return;
    }
    const cols = ["nro_socio", ...filters.columns.filter((c) => c !== "nro_socio")];
    const fixed: FilterSelection = { ...filters, columns: cols };

    // Commit draft filters so the table reflects what was exported.
    setCommittedFilters(fixed);
    setPage(0);

    const fixedLogo = await getFixedLogoFile();
    // Con «Facturan» elegido, el archivo trae lo mismo que la tabla.
    const delListado = soloFacturan ? { estado: "activos", facturan: "1" } : undefined;
    const ok = await onExportWithFilters(format, fixed, fixedLogo, delListado);
    if (ok) setIsExportOpen(false);
  }

  // ---- Chips de filtros activos ----
  type FilterChip = { key: string; label: string };

  const activeChips = useMemo((): FilterChip[] => {
    const chips: FilterChip[] = [];
    const o = committedFilters.otros;
    const v = committedFilters.vencimientos;
    const f = committedFilters.faltantes;

    if (o.estado) chips.push({ key: "estado", label: `Estado: ${o.estado === "activo" ? "Activo" : "Inactivo"}` });
    if (o.sexo) chips.push({ key: "sexo", label: `Sexo: ${o.sexo.toUpperCase()}` });
    if (o.provincia) chips.push({ key: "provincia", label: `Provincia: ${o.provincia}` });
    if (o.especialidad) {
      const id = o.especialidad.startsWith("id:") ? o.especialidad.slice(3) : null;
      const name = id ? (getEspecialidadNameById(id) ?? id) : o.especialidad;
      chips.push({ key: "especialidad", label: `Especialidad: ${name}` });
    }
    if (o.categoria) chips.push({ key: "categoria", label: `Categoría: ${o.categoria}` });
    if (o.condicionImpositiva) chips.push({ key: "condicionImpositiva", label: `Cond. imp.: ${o.condicionImpositiva}` });
    if (o.tieneMalapraxis) chips.push({ key: "tieneMalapraxis", label: o.tieneMalapraxis === "true" ? "Con mala praxis" : "Sin mala praxis" });
    if (o.adherente) chips.push({ key: "adherente", label: `Adherente: ${o.adherente === "si" ? "Sí" : "No"}` });
    if (o.fechaIngresoDesde || o.fechaIngresoHasta) {
      const label = [o.fechaIngresoDesde && `desde ${o.fechaIngresoDesde}`, o.fechaIngresoHasta && `hasta ${o.fechaIngresoHasta}`].filter(Boolean).join(" ");
      chips.push({ key: "fechaIngreso", label: `Ingreso: ${label}` });
    }
    if (o.fechaRecibido) chips.push({ key: "fechaRecibido", label: `Recibido: ${o.fechaRecibido}` });
    if (o.fallecido) chips.push({ key: "fallecido", label: `Fallecido: ${o.fallecido === "si" ? "Sí" : "No"}` });

    if (v.malapraxisVencida) chips.push({ key: "malapraxisVencida", label: "Mala praxis vencida" });
    if (v.malapraxisPorVencer) chips.push({ key: "malapraxisPorVencer", label: "Mala praxis por vencer" });
    if (v.anssalVencido) chips.push({ key: "anssalVencido", label: "ANSSAL vencida" });
    if (v.anssalPorVencer) chips.push({ key: "anssalPorVencer", label: "ANSSAL por vencer" });
    if (v.coberturaVencida) chips.push({ key: "coberturaVencida", label: "Cobertura vencida" });
    if (v.coberturaPorVencer) chips.push({ key: "coberturaPorVencer", label: "Cobertura por vencer" });
    if (v.dias > 0) chips.push({ key: "dias", label: `Próximos ${v.dias} días` });
    if (v.fechaDesde || v.fechaHasta) {
      const label = [v.fechaDesde && `desde ${v.fechaDesde}`, v.fechaHasta && `hasta ${v.fechaHasta}`].filter(Boolean).join(" ");
      chips.push({ key: "fechaVenc", label: `Venc.: ${label}` });
    }

    if (f.enabled) {
      const fieldLabels: Record<string, string> = {
        telefono_consulta: "Tel. consultorio", domicilio_consulta: "Domicilio cons.",
        mail_particular: "Mail", tele_particular: "Tel. particular",
        celular_particular: "Celular", matricula_prov: "Matrícula prov.",
        matricula_nac: "Matrícula nac.", provincia: "Provincia",
        categoria: "Categoría", especialidad: "Especialidad",
        condicion_impositiva: "Cond. imp.", malapraxis: "Mala praxis",
      };
      chips.push({ key: "faltantes", label: `${f.mode === "missing" ? "Sin" : "Con"} ${fieldLabels[f.field] ?? f.field}` });
    }

    return chips;
  }, [committedFilters]);

  function removeFilterChip(chipKey: string) {
    const patchOtros = (patch: Partial<typeof initialFilters.otros>) =>
      (prev: FilterSelection): FilterSelection => ({
        ...prev,
        otros: { ...prev.otros, ...patch },
      });
    const patchVenc = (patch: Partial<typeof initialFilters.vencimientos>) =>
      (prev: FilterSelection): FilterSelection => ({
        ...prev,
        vencimientos: { ...prev.vencimientos, ...patch },
      });

    const updates: Record<string, (prev: FilterSelection) => FilterSelection> = {
      estado: patchOtros({ estado: "" }),
      sexo: patchOtros({ sexo: "" }),
      provincia: patchOtros({ provincia: "" }),
      especialidad: patchOtros({ especialidad: "" }),
      categoria: patchOtros({ categoria: "" }),
      condicionImpositiva: patchOtros({ condicionImpositiva: "" }),
      tieneMalapraxis: patchOtros({ tieneMalapraxis: "" }),
      adherente: patchOtros({ adherente: "" }),
      fechaIngreso: patchOtros({ fechaIngresoDesde: "", fechaIngresoHasta: "" }),
      fechaRecibido: patchOtros({ fechaRecibido: "" }),
      fallecido: patchOtros({ fallecido: "" }),
      malapraxisVencida: patchVenc({ malapraxisVencida: false }),
      malapraxisPorVencer: patchVenc({ malapraxisPorVencer: false }),
      anssalVencido: patchVenc({ anssalVencido: false }),
      anssalPorVencer: patchVenc({ anssalPorVencer: false }),
      coberturaVencida: patchVenc({ coberturaVencida: false }),
      coberturaPorVencer: patchVenc({ coberturaPorVencer: false }),
      dias: patchVenc({ dias: 0 }),
      fechaVenc: patchVenc({ fechaDesde: "", fechaHasta: "" }),
      faltantes: (prev) => ({ ...prev, faltantes: { ...prev.faltantes, enabled: false } }),
    };

    const updater = updates[chipKey];
    if (!updater) return;

    setFilters(updater);
    setCommittedFilters(updater);
    setPage(0);
  }

  if (loading && !initialized) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <p>Cargando socios...</p>
        </div>
      </div>
    );
  }

  if (error && !initialized) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <p>Error: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <Franja titulo="Socios" icono={Users}>
        {TABS_SOCIOS.map(({ id, titulo, icono: Icono }) => (
          <Solapa key={id} activa={tab === id} onClick={() => { setTab(id); setPage(0); }}>
            <Icono size={18} /> {titulo}
          </Solapa>
        ))}
      </Franja>

      <div className={styles.barra}>
        <SearchField
          className={styles.searchBar}
          fullWidth
          placeholder="Buscar por nombre, matrícula o número de socio…"
          value={searchTerm}
          onChange={handleSearchChange}
        />
        {tab === "activos" && (
          <Segmentos
            ariaLabel="Facturación"
            opciones={[...OPCIONES_FACTURACION]}
            valor={facturacion}
            onChange={(v) => { setFacturacion(v); setPage(0); }}
          />
        )}
        <div className={styles.headerActions}>
          {/* Control de calidad del padrón: sólo lectura, no modifica datos. */}
          <Button
            variant="ghost"
            leftIcon={<ShieldCheck size={17} aria-hidden="true" />}
            onClick={() => navigate("/panel/users/auditoria")}
          >
            Control de datos
          </Button>
          <Button
            variant="secondary"
            leftIcon={<SlidersHorizontal size={17} aria-hidden="true" />}
            onClick={() => setIsExportOpen(true)}
          >
            Filtrar y exportar
          </Button>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className={styles.chipsRow}>
          {activeChips.map((chip) => (
            <span key={chip.key} className={styles.chip}>
              {chip.label}
              <BotonPlano
                className={styles.chipRemove}
                onClick={() => removeFilterChip(chip.key)}
                aria-label={`Quitar filtro ${chip.label}`}
              >
                ×
              </BotonPlano>
            </span>
          ))}
          <BotonPlano className={styles.chipClearAll} onClick={resetFilters}>
            Limpiar todo
          </BotonPlano>
        </div>
      )}

      {loading && initialized && (
        <div style={{ textAlign: "center", padding: "8px 0", opacity: 0.6, fontSize: 13 }}>
          Cargando...
        </div>
      )}

      {error && initialized && (
        <div style={{ textAlign: "center", padding: "8px 0", color: "red", fontSize: 13 }}>
          {error}
        </div>
      )}

      {total !== undefined && totalConfiable && (
        <p className={styles.cuenta} aria-live="polite">
          {formatoNumero.format(total)} {tab === "organizaciones" ? "organizaciones" : "médicos"} en el listado
        </p>
      )}

      <div className={styles.tableContainer}>
        <Tabla className={styles.table}>
          <thead>
            <tr>
              <th>Nro. Socio</th>
              <th>Nombre</th>
              <th>Especialidad</th>
              <th>Teléfono</th>
              <th>Matrícula</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 16, textAlign: "center" }}>
                  No hay resultados con los filtros actuales.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>{user.nro_socio ?? "—"}</td>
                  <td className={styles.nameCell}>{user.name}</td>
                  <td>{user.especialidad}</td>
                  <td>{user.phone}</td>
                  <td>{user.matriculaProv}</td>
                  <td>
                    <span className={user.status === "activo" ? styles.statusActive : styles.statusInactive}>
                      {user.status}
                    </span>
                  </td>
                  <td>
                    <BotonVer
                      onClick={() => navigate(`/panel/doctors/${user.id}`)}
                      etiqueta={`Ver más de ${user.name}`}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Tabla>
      </div>

      <Paginador pagina={page + 1} hayMas={!isLastPage} onCambiar={(p) => setPage(p - 1)} ocupado={loading} conPrimera />

      <Modal isOpen={isExportOpen} onClose={() => setIsExportOpen(false)} title="Filtrar y exportar" size="large" sinCabecera>
        <FilterModal
          filters={filters}
          setFilters={setFilters}
          exportError={exportError}
          exportLoading={exportLoading}
          onExport={handleExportWithFilters}
          onApply={handleApplyFilters}
          onClose={() => setIsExportOpen(false)}
          resetFilters={resetFilters}
        />
      </Modal>
    </div>
  );
};

export default UsersList;
