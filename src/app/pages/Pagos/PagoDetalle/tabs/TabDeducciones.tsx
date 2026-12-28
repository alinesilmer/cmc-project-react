import React, { useCallback, useEffect, useState } from "react";
import { deshacerDescuento, editarConcepto, generarDescuento, getDeduccionesPorPago, listarConceptos } from "@/app/pages/Pagos/pagos.api";
import { useAppSnackbar } from "@/app/hooks/useAppSnackbar";
import { useNotify } from "@/app/hooks/useNotify";
import Button from "@/app/components/ui/Button/Button";
import Card from "@/app/components/ui/Card/Card";
import styles from "./tabs.module.scss";
import lq from "../../Liquidacion.module.scss";
import { type Pago, type Concepto, fmt } from "../../types";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import Dialogo from "@/app/components/ui/Dialogo/Dialogo";
import paleta from "@/app/styles/paleta.module.scss";
import { comoErrorApi } from "@/app/shared/lib/httpErrors";
import { compararPorNroConcepto, etiquetaConcepto } from "@/app/shared/lib/conceptos";

type GrupoGenerado = { cantidad: number; importe: number };
type GenResult = {
  /** Deudas anteriores de este concepto que entraron al pago. */
  enrolados: number;
  generados: number;
  /** Médicos que ya tenían este concepto en el período. */
  omitidos: number;
  cargado_total: number;
  /** A dónde fue lo generado. */
  en_pago: GrupoGenerado;
  pendientes: GrupoGenerado;
  caja: GrupoGenerado;
};

/** Una línea por destino de lo generado; las vacías no se muestran. */
const lineasGenerado = (r: GenResult): string[] => {
  const linea = (g: GrupoGenerado, texto: string) => (g.cantidad > 0 ? [`${g.cantidad} ${texto}: $${fmt(g.importe)}`] : []);
  return [
    ...linea(r.en_pago, "en el pago"),
    ...linea(r.pendientes, "pendientes, de médicos que no participan"),
    ...linea(r.caja, "a cobrar por caja"),
    ...(r.enrolados > 0 ? [`${r.enrolados} de períodos anteriores entraron al pago`] : []),
    ...(r.omitidos > 0 ? [`${r.omitidos} médicos ya lo tenían`] : []),
  ];
};
type DeshacerResult = {
  pago_id: number;
  eliminadas: number;
  monto_revertido: string;
};
type ConceptoApi = {
  id: number;
  nombre?: string;
  concepto?: string;
  nro_colegio?: number | null;
  precio?: number | string;
  porcentaje?: number | string;
  generacion_mensual?: boolean;
};

/** Contribuciones, Juzgado y retenciones: los calcula el pago solo, no se generan ni se cargan a mano. */
const LOS_CALCULA_EL_PAGO = new Set([100, 101, 102, 110, 200, 300]);
type PorPagoResult = {
  existe: boolean;
  pago_id: number;
  total: number;
  monto_total: string;
  items: { descuento_id: number; generado_en_pago_id: number | null }[];
  /** Conceptos con algo generado por este pago, haya entrado o haya quedado pendiente. */
  descuentos_generados?: number[];
};

type Props = { pago: Pago; pagoId: number; onRefresh?: () => void };

const TabDeducciones: React.FC<Props> = ({ pago, pagoId, onRefresh }) => {
  const notify = useAppSnackbar();
  const aviso = useNotify();
  const [descuentos, setDescuentos] = useState<Concepto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Deducciones ya generadas para este pago
  const [generadoInfo, setGeneradoInfo] = useState<PorPagoResult | null>(null);

  // Modal generar
  const [genTarget, setGenTarget] = useState<Concepto | null>(null);
  const [generating, setGenerating] = useState(false);

  // Modal deshacer
  const [deshacerTarget, setDeshacerTarget] = useState<Concepto | null>(null);
  const [deshaciendo, setDeshaciendo] = useState(false);

  // Editar descuento
  const [editTarget, setEditTarget] = useState<Concepto | null>(null);
  const [editPrecio, setEditPrecio] = useState("");
  const [editPorcentaje, setEditPorcentaje] = useState("");
  const [editMensual, setEditMensual] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  const loadGeneradoInfo = useCallback(async () => {
    try {
      const info = await getDeduccionesPorPago<PorPagoResult>(pagoId);
      setGeneradoInfo(info);
    } catch {
      // silencioso — no es crítico
    }
  }, [pagoId]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await listarConceptos<ConceptoApi>();
        setDescuentos(
          (data ?? [])
            // 9900 = «Saldo deudor de débitos»: lo crea el cierre del pago, no se genera a mano.
            .filter((d) => Number(d.nro_colegio) !== 9900)
            .map((d) => ({
              id: d.id,
              nombre: d.nombre ?? d.concepto ?? "",
              nro_colegio: d.nro_colegio ?? 0,
              precio: Number(d.precio ?? 0),
              porcentaje: Number(d.porcentaje ?? 0),
              generacion_mensual: d.generacion_mensual ?? true,
            }))
            // Por número de concepto (el del Colegio), no por el id de la tabla.
            .sort((a, b) => compararPorNroConcepto(a.nro_colegio, b.nro_colegio)),
        );
      } catch (e) {
        const err = comoErrorApi(e);
        setError(err?.message || "No se pudieron cargar los descuentos.");
      } finally {
        setLoading(false);
      }
    })();
    loadGeneradoInfo();
  }, [loadGeneradoInfo]);

  // Verifica si debe mostrarse el botón deshacer para este descuento
  const puedeDeshacerItem = (descId: number) =>
    generadoInfo?.descuentos_generados?.includes(descId) ?? false;

  const handleGenerar = async () => {
    if (!genTarget) return;
    setGenerating(true);
    try {
      const result = await generarDescuento<GenResult>(pagoId, genTarget.id);
      const lineas = lineasGenerado(result);
      aviso.success(
        result.generados > 0
          ? `${result.generados} ${result.generados === 1 ? "deducción generada" : "deducciones generadas"}`
          : "No hubo deducciones nuevas para generar",
        lineas.length > 0 ? lineas.map((l) => <div key={l}>{l}</div>) : undefined,
        { duration: 12000 },
      );
      setGenTarget(null);
      await loadGeneradoInfo();
      onRefresh?.();
    } catch (e) {
      const err = comoErrorApi(e);
      const detail = err?.response?.data?.detail;
      notify(
        typeof detail === "string"
          ? detail
          : (err?.message ?? "Error al generar descuentos."),
        "error",
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleDeshacer = async () => {
    if (!deshacerTarget) return;
    setDeshaciendo(true);
    try {
      const result = await deshacerDescuento<DeshacerResult>(pagoId, deshacerTarget.id);
      notify(
        `Se deshicieron ${result.eliminadas} deducción${result.eliminadas !== 1 ? "es" : ""}. Monto revertido: $${fmt(result.monto_revertido)}`,
      );
      setDeshacerTarget(null);
      await loadGeneradoInfo();
      onRefresh?.();
    } catch (e) {
      const err = comoErrorApi(e);
      const detail = err?.response?.data?.detail;
      notify(
        typeof detail === "string"
          ? detail
          : (err?.message ?? "Error al deshacer deducciones."),
        "error",
      );
    } finally {
      setDeshaciendo(false);
    }
  };

  const openEdit = (d: Concepto) => {
    setEditTarget(d);
    setEditPrecio(String(d.precio));
    setEditPorcentaje(String(d.porcentaje));
    setEditMensual(d.generacion_mensual);
  };

  const handleEditSave = async () => {
    if (!editTarget) return;
    setEditSaving(true);
    try {
      const updated = await editarConcepto<Pick<ConceptoApi, "precio" | "porcentaje" | "generacion_mensual">>(editTarget.id, {
        precio: Number(editPrecio),
        porcentaje: Number(editPorcentaje),
        generacion_mensual: editMensual,
      });
      setDescuentos((prev) =>
        prev.map((d) =>
          d.id === editTarget.id
            ? {
                ...d,
                precio: Number(updated.precio ?? editPrecio),
                porcentaje: Number(updated.porcentaje ?? editPorcentaje),
                generacion_mensual: updated.generacion_mensual ?? editMensual,
              }
            : d,
        ),
      );
      setEditTarget(null);
      notify("Concepto guardado correctamente.");
    } catch (e) {
      const err = comoErrorApi(e);
      const detail = err?.response?.data?.detail;
      notify(
        typeof detail === "string"
          ? detail
          : (err?.message ?? "Error al guardar."),
        "error",
      );
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className={styles.tabWrap}>
      <div className={styles.toolbar}>
        <span style={{ fontSize: 13, color: paleta.gray500 }}>
          {descuentos.length} descuento{descuentos.length !== 1 ? "s" : ""}{" "}
          disponibles
        </span>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <Card className={styles.tableCard}>
        {loading ? (
          <div className={styles.loadingState}>Cargando descuentos…</div>
        ) : (
          <div className={styles.tableWrap}>
            <Tabla className={styles.table}>
              <thead>
                <tr>
                  <th>Concepto</th>
                  <th className={styles.numCell}>Precio fijo</th>
                  <th className={styles.numCell}>Porcentaje</th>
                  {pago.estado === "A" && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {descuentos.length === 0 && (
                  <tr>
                    <td
                      colSpan={pago.estado === "A" ? 4 : 3}
                      className={styles.emptyCell}
                    >
                      Sin descuentos disponibles.
                    </td>
                  </tr>
                )}
                {descuentos.map((d) => (
                  <tr key={d.id}>
                    <td>{etiquetaConcepto(d.nro_colegio, d.nombre)}</td>
                    <td className={styles.numCell}>${fmt(d.precio)}</td>
                    <td className={styles.numCell}>{d.porcentaje}%</td>
                    {pago.estado === "A" && (
                      <td>
                        <div className={styles.rowActions}>
                          {d.generacion_mensual ? (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => setGenTarget(d)}
                            >
                              Generar
                            </Button>
                          ) : (
                            <span style={{ fontSize: 12, color: paleta.gray500 }}>
                              {LOS_CALCULA_EL_PAGO.has(d.nro_colegio) ? "Lo calcula el pago" : "Se carga a mano"}
                            </span>
                          )}
                          {puedeDeshacerItem(d.id) && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setDeshacerTarget(d)}
                            >
                              Deshacer
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openEdit(d)}
                          >
                            Editar
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Tabla>
          </div>
        )}
      </Card>

      {/* Modal generar */}
      {genTarget && (
        <Dialogo
          titulo="Generar concepto"
          onClose={() => setGenTarget(null)}
          acciones={
            <>
              <Button
                variant="secondary"
                onClick={() => setGenTarget(null)}
                disabled={generating}
              >
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={handleGenerar}
                disabled={generating}
              >
                {generating ? "Generando…" : "Sí, generar"}
              </Button>
            </>
          }
        >
              {!generating && (
                <p>
                  ¿Generar el descuento <strong>"{etiquetaConcepto(genTarget.nro_colegio, genTarget.nombre)}"</strong>{" "}
                  para el pago actual?
                  <br />
                  Se calculará el monto por cada médico.
                </p>
              )}
              {generating && <p style={{ color: paleta.gray500 }}>Generando…</p>}
            </Dialogo>
      )}

      {/* Modal deshacer */}
      {deshacerTarget && (
        <Dialogo
          titulo="Deshacer descuentos generados"
          peligro
          onClose={() => !deshaciendo && setDeshacerTarget(null)}
          acciones={
            <>
              <Button
                variant="secondary"
                onClick={() => setDeshacerTarget(null)}
                disabled={deshaciendo}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={handleDeshacer}
                disabled={deshaciendo}
              >
                {deshaciendo ? "Deshaciendo…" : "Sí, deshacer"}
              </Button>
            </>
          }
        >
              {!deshaciendo && (
                <>
                  <p>
                    ¿Deshacer las deducciones generadas para{" "}
                    <strong>"{etiquetaConcepto(deshacerTarget.nro_colegio, deshacerTarget.nombre)}"</strong>?
                  </p>
                  <p
                    style={{
                      margin: "8px 0 0",
                      fontSize: 12,
                      color: paleta.gray500,
                    }}
                  >
                    Se eliminan todas las que se generaron en este pago, también las
                    que quedaron pendientes o por caja. No se tocan las deudas de
                    antes, las manuales ni lo ya cobrado.
                  </p>
                </>
              )}
              {deshaciendo && <p style={{ color: paleta.gray500 }}>Deshaciendo…</p>}
            </Dialogo>
      )}

      {/* Modal editar descuento */}
      {editTarget && (
        <Dialogo
          titulo="Editar concepto"
          onClose={() => setEditTarget(null)}
          acciones={
            <>
              <Button
                variant="secondary"
                onClick={() => setEditTarget(null)}
                disabled={editSaving}
              >
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={handleEditSave}
                disabled={editSaving}
              >
                {editSaving ? "Guardando…" : "Guardar"}
              </Button>
            </>
          }
        >
              <p style={{ margin: 0, fontWeight: 600 }}>{etiquetaConcepto(editTarget.nro_colegio, editTarget.nombre)}</p>
              <p
                style={{
                  fontSize: 12,
                  color: paleta.gray500,
                  margin: "4px 0 12px",
                }}
              >
                Si porcentaje {">"} 0, tiene precedencia sobre el precio fijo.
              </p>
              <div className={styles.formRow}>
                <label className={styles.formLabel}>Precio fijo ($)</label>
                <input
                  className={styles.formSelect}
                  type="number"
                  min="0"
                  step="0.01"
                  value={editPrecio}
                  onChange={(e) => setEditPrecio(e.target.value)}
                  disabled={editSaving}
                />
              </div>
              <div className={styles.formRow}>
                <label className={styles.formLabel}>Porcentaje (%)</label>
                <input
                  className={styles.formSelect}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={editPorcentaje}
                  onChange={(e) => setEditPorcentaje(e.target.value)}
                  disabled={editSaving}
                />
              </div>
              {!LOS_CALCULA_EL_PAGO.has(editTarget.nro_colegio) && (
                <label className={lq.casilla}>
                  <input
                    type="checkbox"
                    checked={editMensual}
                    onChange={(e) => setEditMensual(e.target.checked)}
                    disabled={editSaving}
                  />
                  Se genera todos los meses
                </label>
              )}
            </Dialogo>
      )}
    </div>
  );
};

export default TabDeducciones;
