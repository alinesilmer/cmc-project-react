import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardList, Pencil, Copy, ArrowRightCircle, ArrowLeftCircle, Trash2, Users, ChevronDown, ChevronUp,
} from "lucide-react";

import { useAppSnackbar } from "@/app/hooks/useAppSnackbar";
import {
  listarPrestaciones, anularPrestacion, marcarRevisado, moverPeriodo, fetchObraSocialPorCodigo, fetchMedicos,
} from "../../api";
import type { MotivoEliminacion, PrestacionRead, Tipo } from "../../types";
import { detailMessage } from "../../types";
import { formatMoney, parseMoney } from "../../money";
import ConfirmActionModal from "../../components/ConfirmActionModal";
import EliminarPrestacionModal from "../../components/EliminarPrestacionModal";
import styles from "./MedicoPrestacionesTable.module.scss";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import { viaLabel } from "@/app/pages/facturacion/utiles";
import { comoErrorApi, detalleObjeto } from "@/app/shared/lib/httpErrors";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";

// Esta tabla NO pagina: muestra todas las prestaciones del médico en el período que se está cargando.
const PAGE_SIZE = 200;
const MAX_PAGINAS = 25;

type TipoPrestador = "Medico" | "Ayudante" | "Gastos" | "Pediatra" | null;

type PendingAction =
  | { type: "eliminar"; row: PrestacionRead }
  | { type: "mover"; row: PrestacionRead; direccion: "siguiente" | "anterior" };

interface Props {
  codMedico: string | null;
  medicoNombre?: string | null;
  medicoMatricula?: string | number | null;
  codObra?: string | null;
  periodo?: string | null;
  /** Cambiarlo fuerza un refetch — el padre lo incrementa al guardar. */
  refreshKey?: number;
}

const fmtFecha = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  // `new Date("2026-11-01")` parsea las date-only como medianoche UTC, y al mostrarlas en hora local (AR = UTC-3) retroceden un día.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (soloFecha) return `${soloFecha[3]}/${soloFecha[2]}/${soloFecha[1]}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

/** Código de OS normalizado: la columna puede traerlo con espacios o ceros a la izquierda, y así no coincidiría con el `nro_obra_social` numérico del buscador. */
const normCodOs = (cod: string | null | undefined): string | null => {
  const t = (cod ?? "").trim();
  if (!t) return null;
  return /^\d+$/.test(t) ? String(Number(t)) : t;
};

/** "(<nro>) <nombre>" — sin el nombre mientras no se haya resuelto. */
const fmtObraSocial = (cod: string, nombres: Record<string, string>): string =>
  nombres[cod] ? `(${cod}) ${nombres[cod]}` : `(${cod})`;

// `listar_prestaciones` ya puebla `tipo_prestador` (vía `_to_prestacion_read_list`), así que la fila trae el badge correcto de entrada — incluido "Pediatra".
const deriveTipoPrestador = (row: PrestacionRead): TipoPrestador => {
  if (row.tipo_prestador) return row.tipo_prestador;
  if (parseMoney(row.ayudante) > 0) return "Ayudante";
  if (parseMoney(row.honorarios) > 0) return "Medico";
  if (parseMoney(row.gastos) > 0) return "Gastos";
  return null;
};

// Sigla + nombre largo para el `title`.
const tipoPrestadorAbrev = (t: TipoPrestador): string | null => {
  switch (t) {
    case "Medico":   return "M";
    case "Ayudante": return "A";
    case "Gastos":   return "C";
    case "Pediatra": return "PE";
    default:         return null;
  }
};

const tipoPrestadorLabel = (t: TipoPrestador): string => {
  switch (t) {
    case "Medico":   return "Médico";
    case "Ayudante": return "Ayudante";
    case "Gastos":   return "Clínica (gastos)";
    case "Pediatra": return "Pediatra";
    default:         return "";
  }
};

const tipoPrestadorClass = (t: TipoPrestador): string => {
  switch (t) {
    case "Medico":   return styles.tipoPrestadorMedico;
    case "Ayudante": return styles.tipoPrestadorAyudante;
    case "Gastos":   return styles.tipoPrestadorGastos;
    case "Pediatra": return styles.tipoPrestadorPediatra;
    default:         return "";
  }
};

// La columna es angosta: se muestra la sigla y el nombre completo queda en el `title`.
const tipoAbrev = (t: Tipo | null | undefined): string | null => {
  switch (t) {
    case "Consulta":                return "C";
    case "Practica":                return "P";
    case "Honorarios individuales": return "HI";
    case "Sanatorio":               return "S";
    default:                        return null;
  }
};

const tipoClass = (t: Tipo | null | undefined): string => {
  switch (t) {
    case "Consulta":               return styles.tipoConsulta;
    case "Practica":               return styles.tipoPractica;
    case "Honorarios individuales": return styles.tipoHonorarios;
    case "Sanatorio":              return styles.tipoSanatorio;
    default:                       return "";
  }
};
const MedicoPrestacionesTable: React.FC<Props> = ({ codMedico, medicoNombre, medicoMatricula, codObra, periodo, refreshKey }) => {
  const navigate = useNavigate();
  const notify = useAppSnackbar();

  const [rows, setRows] = useState<PrestacionRead[]>([]);
  const [totalCount, setTotalCount] = useState<number | undefined>(undefined);
  // Unidades facturadas (cantidad × sesión), no filas: es lo que muestra el pie.
  const totalUnidades = useMemo(
    () => rows.reduce((acc, r) => acc + (r.cantidad || 1) * (r.sesion || 1), 0),
    [rows],
  );
  const [loading, setLoading] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  // El listado solo trae `cod_obra_social`: los nombres se resuelven aparte y se cachean por código (las páginas repiten la misma OS una y otra vez).
  const [nombresOs, setNombresOs] = useState<Record<string, string>>({});
  const osPedidasRef = useRef<Set<string>>(new Set());

  // Filas con `grupo_equipo_id`: son parte de un equipo (cabecera + ayudante(s) + gastos).
  const [equipos, setEquipos] = useState<Record<number, PrestacionRead[]>>({});
  const equiposPedidosRef = useRef<Set<number>>(new Set());
  // Nombres de los socios que integran esos equipos (el listado de un equipo solo trae `cod_medico`, no el nombre .
  const [nombresIntegrantes, setNombresIntegrantes] = useState<Record<string, string>>({});
  const integrantesPedidosRef = useRef<Set<string>>(new Set());
  const [equiposAbiertos, setEquiposAbiertos] = useState<Set<number>>(new Set());
  const equiposAutoAbiertosRef = useRef<Set<number>>(new Set());

  // Después de guardar cambian varias props casi juntas (refreshKey, médico, OS, período) y salen
  // varios pedidos: solo vale la respuesta del último, si no uno más lento pisa al nuevo.
  const pedidoRef = useRef(0);

  const fetchData = useCallback(async () => {
    const pedido = ++pedidoRef.current;
    if (!codMedico) { setRows([]); setTotalCount(undefined); setLoading(false); return; }
    setLoading(true);
    try {
      const filtros = {
        cod_medico: codMedico,
        cod_obra: codObra ?? undefined,
        periodo: periodo ?? undefined,
        // Esta tabla es la de trabajo bajo el formulario de carga: solo tiene sentido mostrar lo que todavía se puede tocar.
        estado: "A" as const,
        // El `estado` de arriba es una copia denormalizada de "mi factura está abierta" y puede mentir.
        solo_facturas_abiertas: true,
      };
      const todas: PrestacionRead[] = [];
      let total: number | undefined;
      for (let pagina = 0; pagina < MAX_PAGINAS; pagina += 1) {
        const { data, totalCount: tc } = await listarPrestaciones({
          ...filtros,
          limit: PAGE_SIZE,
          offset: pagina * PAGE_SIZE,
        });
        todas.push(...data);
        if (tc !== undefined) total = tc;
        if (data.length < PAGE_SIZE) break;
        if (total !== undefined && todas.length >= total) break;
      }
      if (pedido !== pedidoRef.current) return;
      // Los equipos se vuelven a pedir con las filas nuevas: una edición puede haber sumado o quitado ayudantes.
      equiposPedidosRef.current = new Set();
      setRows(todas);
      setTotalCount(total ?? todas.length);
    } catch (e) {
      if (pedido !== pedidoRef.current) return;
      const err = comoErrorApi(e);
      notify(detailMessage(err?.response?.data?.detail) || "Error al cargar las prestaciones del médico.", "error");
    } finally {
      if (pedido === pedidoRef.current) setLoading(false);
    }
  }, [codMedico, codObra, periodo, notify]);

  // `refreshKey` no se lee acá dentro: es un disparador explícito del padre para volver a pedir el listado después de guardar.
  useEffect(() => { fetchData(); }, [fetchData, refreshKey]);

  // Resuelve los nombres de las obras sociales que aparecen en la página actual.
  useEffect(() => {
    const faltantes = Array.from(
      new Set(rows.map((r) => normCodOs(r.cod_obra_social)).filter((c): c is string => !!c)),
    ).filter((cod) => !osPedidasRef.current.has(cod));
    if (faltantes.length === 0) return;
    faltantes.forEach((cod) => osPedidasRef.current.add(cod));

    let active = true;
    (async () => {
      // Sin `limit`: el endpoint lo topea en 20 y cualquier valor mayor responde 422. Best-effort: si una falla, esa celda queda solo con el número.
      const res = await Promise.allSettled(faltantes.map((cod) => fetchObraSocialPorCodigo(cod)));
      if (!active) return;
      const nuevos: Record<string, string> = {};
      res.forEach((r, i) => {
        if (r.status !== "fulfilled") return;
        // `/obras-sociales` es un buscador: puede traer parecidos, así que se toma el que coincide exacto con el código de la prestación.
        const os = r.value.find((x) => String(x.nro_obra_social) === faltantes[i]);
        // Los nombres vienen de una columna CHAR: llegan con espacios al final.
        const nombre = os?.nombre?.trim();
        if (nombre) nuevos[faltantes[i]] = nombre;
      });
      if (Object.keys(nuevos).length > 0) setNombresOs((prev) => ({ ...prev, ...nuevos }));
    })();
    return () => { active = false; };
  }, [rows]);

  // Por cada fila con `grupo_equipo_id`, trae el resto del equipo (cabecera + ayudante(s) + gastos) para poder mostrarlo agrupado.
  useEffect(() => {
    const idsGrupo = Array.from(
      new Set(rows.map((r) => r.grupo_equipo_id).filter((g): g is number => g != null)),
    ).filter((gid) => !equiposPedidosRef.current.has(gid));
    if (idsGrupo.length === 0) return;
    idsGrupo.forEach((gid) => equiposPedidosRef.current.add(gid));

    let active = true;
    let terminado = false;
    (async () => {
      const res = await Promise.allSettled(
        idsGrupo.map((gid) => listarPrestaciones({ grupo_equipo_id: gid, estado: "A", limit: 20 })),
      );
      if (!active) return;
      terminado = true;
      const nuevos: Record<number, PrestacionRead[]> = {};
      res.forEach((r, i) => {
        if (r.status !== "fulfilled") return;
        nuevos[idsGrupo[i]] = r.value.data;
      });
      if (Object.keys(nuevos).length > 0) {
        setEquipos((prev) => ({ ...prev, ...nuevos }));
        // Los equipos arrancan desplegados: el operador tiene que ver de entrada quiénes lo integran, sin necesidad de clickear el badge.
        // Solo la primera vez: al recargar después de guardar, los que el operador cerró quedan cerrados.
        const primeraVez = Object.keys(nuevos).map(Number).filter((gid) => !equiposAutoAbiertosRef.current.has(gid));
        primeraVez.forEach((gid) => equiposAutoAbiertosRef.current.add(gid));
        if (primeraVez.length > 0) {
          setEquiposAbiertos((prev) => {
            const next = new Set(prev);
            primeraVez.forEach((gid) => next.add(gid));
            return next;
          });
        }
      }
    })();
    return () => {
      active = false;
      // Cortado a mitad de camino (cambiaron las filas): se liberan para que el próximo pase los pida.
      if (!terminado) idsGrupo.forEach((gid) => equiposPedidosRef.current.delete(gid));
    };
  }, [rows]);

  // Nombres de los socios que integran los equipos ya traídos (el listado por `grupo_equipo_id` solo trae `cod_medico`, igual que el listado principal).
  useEffect(() => {
    const codsVistos = new Set<string>();
    Object.values(equipos).forEach((miembros) => miembros.forEach((m) => codsVistos.add(m.cod_medico)));
    const faltantes = Array.from(codsVistos).filter(
      (cod) => cod !== codMedico && !integrantesPedidosRef.current.has(cod),
    );
    if (faltantes.length === 0) return;
    faltantes.forEach((cod) => integrantesPedidosRef.current.add(cod));

    let active = true;
    (async () => {
      const res = await Promise.allSettled(faltantes.map((cod) => fetchMedicos(cod)));
      if (!active) return;
      const nuevos: Record<string, string> = {};
      res.forEach((r, i) => {
        if (r.status !== "fulfilled") return;
        const medico = r.value.find((m) => m.cod === faltantes[i]);
        if (medico?.nombre) nuevos[faltantes[i]] = medico.nombre;
      });
      if (Object.keys(nuevos).length > 0) setNombresIntegrantes((prev) => ({ ...prev, ...nuevos }));
    })();
    return () => { active = false; };
  }, [equipos, codMedico]);

  const toggleEquipo = (gid: number) => {
    setEquiposAbiertos((prev) => {
      const next = new Set(prev);
      if (next.has(gid)) next.delete(gid); else next.add(gid);
      return next;
    });
  };

  // "(nro) nombre" de un integrante del equipo — usa el médico de esta pantalla si coincide.
  const nombreIntegrante = (cod: string): string | null => {
    if (cod === codMedico) return medicoNombre ?? null;
    return nombresIntegrantes[cod] ?? null;
  };

  const withBusy = async (id: number, fn: () => Promise<void>) => {
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      await fn();
    } finally {
      setBusyIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  };

  if (!codMedico) return null;

  const handleToggleRevisado = (row: PrestacionRead) => {
    const nextValue = !row.revisado;
    setRows((prev) => prev.map((r) => r.id === row.id ? { ...r, revisado: nextValue } : r));
    withBusy(row.id, async () => {
      try {
        const filas = await marcarRevisado(nextValue ? { marcados: [row.id] } : { desmarcados: [row.id] });
        // Al tildar la cabecera el servidor también tilda a su equipo: se refleja lo que devolvió.
        const delEquipo = new Set(filas.map((f) => f.id).filter((x) => x !== row.id));
        if (delEquipo.size > 0) {
          setRows((prev) => prev.map((r) => delEquipo.has(r.id) ? { ...r, revisado: nextValue } : r));
        }
      } catch {
        setRows((prev) => prev.map((r) => r.id === row.id ? { ...r, revisado: !nextValue } : r));
        notify("No se pudo actualizar el estado de auditoría.", "error");
      }
    });
  };

  // El destino es la misma pantalla con otro id/query: React Router no resetea el scroll, y como el click se hace desde la tabla.
  const irAlFormulario = (to: string) => {
    navigate(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // `from=carga` le dice al formulario de edición que, al guardar, tiene que volver acá (al formulario de carga) y no al listado general de períodos.
  const handleEditar = (row: PrestacionRead) => {
    irAlFormulario(`/panel/facturacion/carga/${row.id}?from=carga`);
  };

  // Precarga el formulario de carga con los datos de esta fila, pero como una prestación nueva (POST) — la original no se toca.
  const handleReplicar = (row: PrestacionRead) => {
    irAlFormulario(`/panel/facturacion/carga?replicar=${row.id}`);
  };

  const handleEliminar = (row: PrestacionRead) => setPendingAction({ type: "eliminar", row });

  const handleMoverPeriodo = (row: PrestacionRead, direccion: "siguiente" | "anterior") =>
    setPendingAction({ type: "mover", row, direccion });

  // Eliminar al médico (la cabecera) se lleva a todo su equipo; eliminar a un ayudante o al
  // pediatra anula solo esa fila y el resto del equipo queda como estaba.
  const esIntegrante = (row: PrestacionRead): boolean => {
    const t = deriveTipoPrestador(row);
    return t === "Ayudante" || t === "Pediatra";
  };

  const executeEliminar = (
    row: PrestacionRead, motivo: MotivoEliminacion, detalle: string | null, onSuccess: () => void,
  ) =>
    withBusy(row.id, async () => {
      try {
        const conEquipo = !esIntegrante(row);
        await anularPrestacion(row.id, { conEquipo, motivo, detalle });
        notify(conEquipo && row.grupo_equipo_id != null ? "Prestación y equipo anulados." : "Prestación anulada.");
        // Sale de la tabla en el acto; el refetch de atrás reacomoda la paginación.
        setRows((prev) => prev.filter((r) => r.id !== row.id && !(conEquipo && row.grupo_equipo_id != null && r.grupo_equipo_id === row.grupo_equipo_id)));
        // El equipo cambió: se descarta lo cacheado para que se vuelva a pedir.
        if (row.grupo_equipo_id != null) {
          const gid = row.grupo_equipo_id;
          equiposPedidosRef.current.delete(gid);
          setEquipos((prev) => { const next = { ...prev }; delete next[gid]; return next; });
        }
        fetchData();
        onSuccess();
      } catch (e) {
        const err = comoErrorApi(e);
        const status = err?.response?.status;
        if (status === 403) {
          notify("Solo podés anular tus propias prestaciones.", "error");
        } else {
          notify(detailMessage(err?.response?.data?.detail) || "No se pudo anular.", "error");
        }
      }
    });

  const executeMover = (row: PrestacionRead, direccion: "siguiente" | "anterior", onSuccess: () => void) =>
    withBusy(row.id, async () => {
      try {
        if (!row.cod_obra_social) {
          notify("La prestación no tiene obra social — no se puede mover.", "error");
          return;
        }
        const result = await moverPeriodo({
          cod_obra: row.cod_obra_social,
          periodo_origen: row.periodo,
          ids: [row.id],
          direccion,
        });
        notify(`Prestación movida al período ${result.periodo_destino}.`);
        fetchData();
        onSuccess();
      } catch (e) {
        const err = comoErrorApi(e);
        const detail = err.response?.data?.detail;
        const msg = typeof detail === "string" ? detail : detalleObjeto(e)?.mensaje ?? "No se pudo mover la prestación.";
        notify(msg, "error");
      }
    });

  // Eliminar confirma desde su propio diálogo (con el motivo): no pasa por acá.
  const handleConfirmPending = () => {
    if (pendingAction?.type === "mover") {
      executeMover(pendingAction.row, pendingAction.direccion, () => setPendingAction(null));
    }
  };

  // Sin ninguna fila editable (todas de una factura cerrada) no hay nada que accionar: se saca la columna.
  const hayAcciones = rows.some((r) => r.estado === "A");
  const columnasTotal = hayAcciones ? 19 : 18;

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <span className={styles.headerIcon}>
          <ClipboardList size={18} />
        </span>
        <div>
          <h2 className={styles.title}>Listado de prestaciones</h2>
          {/* Se nombra al médico en vez de decir "el seleccionado": tras guardar la tabla sigue mostrándolo aunque el formulario ya lo haya limpiado. */}
          <p className={styles.subtitle}>
            Prestaciones de {medicoNombre ? `${codMedico} · ${medicoNombre}` : `el socio ${codMedico}`}
            {codObra && ` · obra social ${codObra}`}
            {periodo && ` · período ${periodo}`}
            .
          </p>
        </div>
      </div>

      <div className={styles.layout}>
        <div className={styles.tableWrap}>
          <Tabla className={styles.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Socio</th>
                <th>Obra social</th>
                <th>Autorización</th>
                <th>Fecha</th>
                <th>Código</th>
                <th>Vía</th>
                <th>Nro Afiliado</th>
                <th>Afiliado</th>
                <th>Cantidad</th>
                <th>%</th>
                <th>Honorarios</th>
                <th>Gastos</th>
                <th>Coseguro</th>
                <th>TP</th>
                <th>Valor unitario</th>
                <th>Total</th>
                <th>Tipo</th>
                {hayAcciones && <th className={styles.thActions}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={columnasTotal} className={styles.loadingCell}>Cargando…</td></tr>
              )}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={columnasTotal} className={styles.emptyCell}>Este médico no tiene prestaciones cargadas.</td></tr>
              )}
              {!loading && rows.map((row) => {
                const editable = row.estado === "A";
                const busy = busyIds.has(row.id);
                const tipoPrestador = deriveTipoPrestador(row);
                const codOs = normCodOs(row.cod_obra_social);
                // Un equipo real tiene otros integrantes además de esta fila (cabecera, ayudante(s), gastos).
                const gid = row.grupo_equipo_id ?? null;
                const equipo = gid != null ? equipos[gid] : undefined;
                const companeros = equipo ? equipo.filter((m) => m.id !== row.id) : [];
                const esEquipo = companeros.length > 0;
                const abierto = gid != null && equiposAbiertos.has(gid);
                return (
                  <React.Fragment key={row.id}>
                  <tr
                    className={`${styles.dataRow} ${row.revisado ? styles.rowRevisada : ""}`}
                  >
                    <td className={styles.idCell}>{row.id}</td>
                    <td>
                      <div className={styles.socioCell}>
                        <span className={styles.socioNro}>
                          {row.cod_medico}
                          {medicoMatricula != null && <span className={styles.socioMatricula}> - {medicoMatricula}</span>}
                        </span>
                        <span className={styles.socioNombre}>{medicoNombre ?? "—"}</span>
                        {esEquipo && (
                          <BotonPlano
                            type="button"
                            className={`${styles.teamBadge} ${abierto ? styles.teamBadgeOpen : ""}`}
                            title="Esta prestación es parte de un equipo (médico, ayudante y/o gastos)"
                            onClick={() => toggleEquipo(gid as number)}
                          >
                            <Users size={11} />
                            Equipo quirúrgico
                            {abierto ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                          </BotonPlano>
                        )}
                      </div>
                    </td>
                    <td title={codOs ? fmtObraSocial(codOs, nombresOs) : undefined}>
                      {codOs ? (
                        <span className={styles.osCell}>
                          <span className={styles.osNro}>({codOs})</span>
                          {/* Mientras el nombre no esté resuelto se muestra solo el número. */}
                          {nombresOs[codOs] && ` ${nombresOs[codOs]}`}
                        </span>
                      ) : <span className={styles.mutedText}>—</span>}
                    </td>
                    <td>{row.autorizacion || <span className={styles.mutedText}>—</span>}</td>
                    <td className={styles.fechaCell}>
                      {fmtFecha(row.fecha_practica)}
                      {row.fecha_prescripcion && (
                        <span className={styles.prescripcion} title="Fecha de prescripción">Presc. {fmtFecha(row.fecha_prescripcion)}</span>
                      )}
                    </td>
                    <td><span className={styles.codeCell}>{row.cod_nomenclador ?? "—"}</span></td>
                    <td>
                      {row.via ? (
                        <span
                          className={`${styles.viaBadge} ${row.via === "L" ? styles.viaLaparoscopica : ""}`}
                          title={viaLabel(row.via)}
                        >
                          {row.via}
                        </span>
                      ) : <span className={styles.mutedText}>—</span>}
                    </td>
                    <td>{row.dni_paciente || <span className={styles.mutedText}>—</span>}</td>
                    <td>{row.nombre_paciente || row.dni_paciente || <span className={styles.mutedText}>—</span>}</td>
                    <td>
                      <div className={styles.cantidadCell}>
                        <span className={styles.cantidadMain}>Cant. {row.cantidad ?? "—"}</span>
                        <span className={styles.cantidadSub}>Sesión {row.sesion ?? "—"}</span>
                      </div>
                    </td>
                    <td>{row.porcentaje != null ? `${row.porcentaje}%` : "—"}</td>
                    {/* Fila de ayudante: muestra lo que cobra (guardado en `ayudante`, honorarios en 0). */}
                    <td><span className={styles.moneyCell}>{formatMoney(deriveTipoPrestador(row) === "Ayudante" ? row.ayudante : row.honorarios)}</span></td>
                    <td><span className={styles.moneyCell}>{formatMoney(row.gastos)}</span></td>
                    <td>
                      {parseMoney(row.coseguro) > 0
                        ? <span className={styles.moneyCell}>{formatMoney(row.coseguro)}</span>
                        : <span className={styles.mutedText}>—</span>}
                    </td>
                    <td>
                      {tipoPrestador ? (
                        <span
                          className={`${styles.tipoPrestadorBadge} ${tipoPrestadorClass(tipoPrestador)}`}
                          title={tipoPrestadorLabel(tipoPrestador)}
                        >
                          {tipoPrestadorAbrev(tipoPrestador)}
                        </span>
                      ) : <span className={styles.mutedText}>—</span>}
                    </td>
                    <td>
                      {/* Honorarios + gastos; el ayudante cobra un único monto aparte. */}
                      {tipoPrestador === "Ayudante"
                        ? <span className={styles.mutedText}>—</span>
                        : <span className={styles.moneyCell}>{formatMoney(parseMoney(row.honorarios) + parseMoney(row.gastos) - parseMoney(row.coseguro))}</span>}
                    </td>
                    <td>
                      <span className={styles.subtotalCell}>{formatMoney(row.importe_total)}</span>
                      {row.sin_valorizar && (
                        <span className={styles.sinValorizar} title="Cargada en $0: el código todavía no tenía precio. Se revaloriza al cargar el precio.">
                          Sin valorizar
                        </span>
                      )}
                    </td>
                    <td>
                      {row.tipo ? (
                        <span className={`${styles.tipoBadge} ${tipoClass(row.tipo)}`} title={row.tipo}>
                          {/* Si apareciera un tipo nuevo sin sigla, se muestra tal cual en vez de perder el dato. */}
                          {tipoAbrev(row.tipo) ?? row.tipo}
                        </span>
                      ) : <span className={styles.mutedText}>—</span>}
                    </td>
                    {hayAcciones && <td>
                      {editable && <div className={styles.actionsCell}>
                        <span className={`${styles.auditCheckboxWrap} ${row.revisado ? styles.auditCheckboxOn : ""}`}>
                          <input
                            type="checkbox"
                            className={styles.auditCheckbox}
                            checked={!!row.revisado}
                            onChange={() => handleToggleRevisado(row)}
                            title="Marcar como auditado"
                          />
                        </span>
                        <BotonPlano
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnEdit}`}
                          title="Editar"
                          disabled={!editable || busy}
                          onClick={() => handleEditar(row)}
                        >
                          <Pencil size={15} />
                        </BotonPlano>
                        <BotonPlano
                          type="button"
                          className={styles.iconBtn}
                          title="Replicar carga"
                          disabled={busy}
                          onClick={() => handleReplicar(row)}
                        >
                          <Copy size={15} />
                        </BotonPlano>
                        <BotonPlano
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnMove}`}
                          title={row.revisado ? "Está marcada: desmarcala para moverla" : "Mover al período anterior"}
                          disabled={!editable || busy || row.revisado}
                          onClick={() => handleMoverPeriodo(row, "anterior")}
                        >
                          <ArrowLeftCircle size={16} />
                        </BotonPlano>
                        <BotonPlano
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnMove}`}
                          title={row.revisado ? "Está marcada: desmarcala para moverla" : "Mover al período siguiente"}
                          disabled={!editable || busy || row.revisado}
                          onClick={() => handleMoverPeriodo(row, "siguiente")}
                        >
                          <ArrowRightCircle size={16} />
                        </BotonPlano>
                        <BotonPlano
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnDelete}`}
                          title="Eliminar"
                          disabled={!editable || busy}
                          onClick={() => handleEliminar(row)}
                        >
                          <Trash2 size={15} />
                        </BotonPlano>
                      </div>}
                    </td>}
                  </tr>
                  {esEquipo && abierto && (
                    <tr className={styles.teamDetailRow}>
                      <td colSpan={columnasTotal}>
                        <div className={styles.teamDetailContent}>
                          <span className={styles.teamDetailLabel}>
                            <Users size={13} /> Integrantes del equipo
                          </span>
                          {equipo!.map((m) => {
                            const rolM = deriveTipoPrestador(m);
                            const nombre = nombreIntegrante(m.cod_medico);
                            return (
                              <span
                                key={m.id}
                                className={`${styles.teamMember} ${m.id === row.id ? styles.teamMemberActual : ""}`}
                              >
                                {rolM && (
                                  <span
                                    className={`${styles.tipoPrestadorBadge} ${tipoPrestadorClass(rolM)}`}
                                    title={tipoPrestadorLabel(rolM)}
                                  >
                                    {tipoPrestadorAbrev(rolM)}
                                  </span>
                                )}
                                <span className={styles.teamMemberNombre}>
                                  {m.cod_medico}{nombre && ` · ${nombre}`}
                                </span>
                                <span className={styles.teamMemberMoney}>{formatMoney(m.importe_total)}</span>
                              </span>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </Tabla>
        </div>

        {/* Sin paginado: el pie sólo informa cuántas filas hay en pantalla. */}
        <div className={styles.pagination}>
          <span className={styles.pageInfo}>
            {totalCount !== undefined ? `${totalUnidades} prestación${totalUnidades !== 1 ? "es" : ""}` : "—"}
          </span>
        </div>
      </div>

      {pendingAction?.type === "eliminar" && (
        <EliminarPrestacionModal
          isOpen
          prestacionId={pendingAction.row.id}
          descripcion={<>Socio {pendingAction.row.cod_medico} · código {pendingAction.row.cod_nomenclador ?? "—"}</>}
          aviso={
            esIntegrante(pendingAction.row)
              ? "Se elimina solo a este integrante del equipo. No se puede deshacer."
              : pendingAction.row.grupo_equipo_id != null
                ? "Se elimina también todo su equipo (ayudantes y pediatra), con el mismo motivo. No se puede deshacer."
                : "No se puede deshacer. El médico deja de verla en su panel."
          }
          onClose={() => setPendingAction(null)}
          onConfirm={(motivo, detalle) =>
            executeEliminar(pendingAction.row, motivo, detalle, () => setPendingAction(null))}
          loading={busyIds.has(pendingAction.row.id)}
        />
      )}

      {pendingAction?.type === "mover" && (
        <ConfirmActionModal
          isOpen
          icon={pendingAction.direccion === "siguiente" ? ArrowRightCircle : ArrowLeftCircle}
          variant="primary"
          title={pendingAction.direccion === "siguiente" ? "Mover al período siguiente" : "Mover al período anterior"}
          message={
            <>El ID Nº <strong>{pendingAction.row.id}</strong> — ¿confirmás moverla al{" "}
              <strong>{pendingAction.direccion === "siguiente" ? "período siguiente" : "período anterior"}</strong>?</>
          }
          confirmLabel="Mover"
          onClose={() => setPendingAction(null)}
          onConfirm={handleConfirmPending}
          loading={busyIds.has(pendingAction.row.id)}
        />
      )}
    </div>
  );
};

export default MedicoPrestacionesTable;
