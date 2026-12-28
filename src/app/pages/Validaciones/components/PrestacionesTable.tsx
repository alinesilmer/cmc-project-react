import { FileText, Inbox, Paperclip, Trash2 } from "lucide-react";

import { motivoResumido } from "../motivoValidacion";
import { formatFecha, formatMoneda } from "../validaciones.types";
import type { EstadoPrestacion, Prestacion } from "../validaciones.types";
import s from "./Tablas.module.scss";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import { useVeImportes } from "../useVeImportes";

interface Props {
  prestaciones: Prestacion[];
  cargando: boolean;
  /** Obra social donde el médico puede adjuntar la orden aunque no sea obligatoria. */
  permiteAdjuntarOrden?: boolean;
  /** La obra social descuenta coseguro (hoy Boreal): se muestra la columna. */
  mostrarCoseguro?: boolean;
  /** Cuando el listado junta varias obras sociales, el nombre de la de cada fila. */
  nombreObra?: (obraSocial: number) => string | undefined;
  onEliminar: (p: Prestacion) => void;
  /** Abre la gestión de documentos de la prestación (ver, agregar, reemplazar, eliminar). */
  onDocumentos?: (p: Prestacion) => void;
  /** Período cerrado: no se puede eliminar ni modificar la documentación, sólo verla. */
  soloLectura?: boolean;
}

/** Hay algo que mostrar de la documentación: la exige, ya tiene archivos, o la obra social deja adjuntar la orden. */
function conDocumentos(p: Prestacion, permiteAdjuntarOrden: boolean): boolean {
  return p.documentacion !== "no_aplica" || p.documentos.length > 0 || permiteAdjuntarOrden;
}

function textoDocumentos(p: Prestacion): string {
  if (p.documentacion === "falta") return "Falta documentación";
  return p.documentos.length > 0 ? `Documentos (${p.documentos.length})` : "Adjuntar";
}

const ETIQUETA_ESTADO: Record<Exclude<EstadoPrestacion, "pendiente">, string> = {
  autorizada: "Autorizada",
  rechazada: "Rechazada",
  cargada: "Cargada",
};

/** `pendiente` ya no se emite (queda en filas viejas): para el Colegio es un rechazo y así se muestra. */
const estadoVisible = (estado: EstadoPrestacion): Exclude<EstadoPrestacion, "pendiente"> =>
  estado === "pendiente" ? "rechazada" : estado;

/** El número de validación sólo vale si la prestación se cargó: en una rechazada es la referencia interna de la obra social y se confunde con una autorización. */
const nroValidacionVisible = (p: Prestacion): string =>
  estadoVisible(p.estado) === "rechazada" ? "—" : (p.nroValidacion ?? "—");

/** El estado y, si no se cargó, el motivo resumido en letra chica (el texto completo de la obra social queda en el tooltip). */
function EstadoChip({ estado, detalle }: { estado: EstadoPrestacion; detalle?: string }) {
  const visible = estadoVisible(estado);

  return (
    <div className={s.estadoCelda}>
      <span className={`${s.chip} ${s[`chip_${visible}`]}`} title={detalle}>
        {ETIQUETA_ESTADO[visible]}
      </span>
      {visible === "rechazada" && (
        <span className={s.motivoChico} title={detalle}>
          {motivoResumido(detalle)}
        </span>
      )}
    </div>
  );
}

export default function PrestacionesTable({
  prestaciones,
  cargando,
  permiteAdjuntarOrden = false,
  mostrarCoseguro = false,
  nombreObra,
  onEliminar,
  onDocumentos,
  soloLectura = false,
}: Props) {
  const conImportes = useVeImportes();

  if (cargando)
    return (
      <div className={s.skeletonWrap}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={s.skeletonRow} />
        ))}
      </div>
    );

  if (prestaciones.length === 0)
    return (
      <div className={s.empty}>
        <Inbox size={30} />
        <p>Todavía no cargaste prestaciones en este período.</p>
      </div>
    );

  const totalPeriodo = prestaciones
    // `cargada` también factura: es el estado de Boreal y Omint, que con el filtro sólo por `autorizada` mostraban siempre $ 0.
    .filter((p) => p.estado === "autorizada" || p.estado === "cargada")
    .reduce((acc, p) => acc + p.total, 0);

  return (
    <>
      <div className={s.tableWrap}>
        <Tabla className={s.table}>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Código</th>
              <th>Afiliado</th>
              <th>Validación</th>
              <th>Estado</th>
              {conImportes && (
                <>
                  <th className={s.right}>Honorarios</th>
                  <th className={s.right}>Gastos</th>
                  {mostrarCoseguro && <th className={s.right}>Coseguro</th>}
                  <th className={s.right}>Total</th>
                </>
              )}
              <th className={s.center}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {prestaciones.map((p) => (
              <tr key={p.id}>
                <td>{formatFecha(p.fecha)}</td>
                <td>
                  <span className={s.codigo}>{p.codigo}</span>
                  <span className={s.codigoDesc}>{p.descripcion}</span>
                  {nombreObra && <span className={s.codigoDesc}>{nombreObra(p.obraSocial)}</span>}
                </td>
                {/* Sólo el nombre: el número de afiliado no queda a la vista una vez cargada la prestación. */}
                <td>
                  <span className={s.afiliadoNombre}>{p.nombreAfiliado}</span>
                </td>
                <td className={s.mono}>{nroValidacionVisible(p)}</td>
                <td>
                  <EstadoChip estado={p.estado} detalle={p.estadoDetalle} />
                </td>
                {conImportes && (
                  <>
                    <td className={`${s.right} ${s.mono}`}>{formatMoneda(p.honorarios)}</td>
                    <td className={`${s.right} ${s.mono}`}>{formatMoneda(p.gastos)}</td>
                    {mostrarCoseguro && (
                      <td className={`${s.right} ${s.mono}`}>{p.coseguro > 0 ? formatMoneda(p.coseguro) : "—"}</td>
                    )}
                    <td className={`${s.right} ${s.mono} ${s.total}`}>
                      {formatMoneda(p.total)}
                    </td>
                  </>
                )}
                <td className={s.center}>
                  <div className={s.rowActions}>
                    {onDocumentos && conDocumentos(p, permiteAdjuntarOrden) && (!soloLectura || p.documentos.length > 0) && (
                      <BotonPlano
                        type="button"
                        className={`${s.docBtn} ${p.documentacion === "falta" ? s.docBtnFalta : p.documentos.length ? s.docBtnOk : ""}`}
                        title="Documentación de la prestación"
                        onClick={() => onDocumentos(p)}
                      >
                        {p.documentos.length ? <FileText size={15} /> : <Paperclip size={15} />}
                        {textoDocumentos(p)}
                      </BotonPlano>
                    )}
                    {!soloLectura && (
                      <BotonPlano
                        type="button"
                        className={`${s.iconBtn} ${s.iconBtnDanger}`}
                        title="Eliminar prestación"
                        onClick={() => onEliminar(p)}
                      >
                        <Trash2 size={15} />
                      </BotonPlano>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          {conImportes && (
            <tfoot>
              <tr>
                <td colSpan={mostrarCoseguro ? 8 : 7} className={s.right}>
                  Total autorizado del período
                </td>
                <td className={`${s.right} ${s.mono} ${s.total}`}>
                  {formatMoneda(totalPeriodo)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </Tabla>
      </div>

      {/* Mismas filas, en tarjetas, para pantallas chicas. */}
      <ul className={s.cardList}>
        {prestaciones.map((p) => (
          <li key={p.id} className={s.card}>
            <div className={s.cardTop}>
              <div>
                <span className={s.codigo}>{p.codigo}</span>
                <span className={s.codigoDesc}>{p.descripcion}</span>
                {nombreObra && <span className={s.codigoDesc}>{nombreObra(p.obraSocial)}</span>}
              </div>
              <EstadoChip estado={p.estado} detalle={p.estadoDetalle} />
            </div>

            <dl className={s.cardData}>
              <div>
                <dt>Fecha</dt>
                <dd>{formatFecha(p.fecha)}</dd>
              </div>
              <div>
                <dt>Afiliado</dt>
                <dd>
                  {p.nombreAfiliado}
                </dd>
              </div>
              <div>
                <dt>Validación</dt>
                <dd className={s.mono}>{nroValidacionVisible(p)}</dd>
              </div>
              {conImportes && mostrarCoseguro && p.coseguro > 0 && (
                <div>
                  <dt>Coseguro</dt>
                  <dd className={s.mono}>{formatMoneda(p.coseguro)}</dd>
                </div>
              )}
              {conImportes && (
                <div>
                  <dt>Total</dt>
                  <dd className={`${s.mono} ${s.total}`}>{formatMoneda(p.total)}</dd>
                </div>
              )}
            </dl>

            <div className={s.cardActions}>
              {onDocumentos && conDocumentos(p, permiteAdjuntarOrden) && (!soloLectura || p.documentos.length > 0) && (
                <BotonPlano
                  type="button"
                  className={`${s.cardBtn} ${p.documentacion === "falta" ? s.docBtnFalta : ""}`}
                  onClick={() => onDocumentos(p)}
                >
                  {p.documentos.length ? <FileText size={15} /> : <Paperclip size={15} />}
                  {textoDocumentos(p)}
                </BotonPlano>
              )}
              {!soloLectura && (
                <BotonPlano
                  type="button"
                  className={`${s.cardBtn} ${s.cardBtnDanger}`}
                  onClick={() => onEliminar(p)}
                >
                  <Trash2 size={15} /> Eliminar
                </BotonPlano>
              )}
            </div>
          </li>
        ))}

        {conImportes && (
          <li className={s.cardTotal}>
            <span>Total autorizado del período</span>
            <strong>{formatMoneda(totalPeriodo)}</strong>
          </li>
        )}
      </ul>
    </>
  );
}
