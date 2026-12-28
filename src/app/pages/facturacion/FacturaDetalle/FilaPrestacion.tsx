import React from "react";

import type { PrestacionFacturaDetalle, Tipo } from "../types";
import { TIPO_ABREV, TIPO_LABEL, TIPO_PRESTADOR_ABREV } from "../constants";
import { formatMoney, parseMoney } from "../money";
import type { ColumnaVista } from "./vista/types";
import comun from "./Comun.module.scss";
import styles from "./FilaPrestacion.module.scss";;
import { viaLabel } from "@/app/pages/facturacion/utiles";
import { fmtFecha } from "@/app/pages/facturacion/utiles";
import AccionesPrestacion from "./AccionesPrestacion";

// La prestación "aplanada" con los datos de su socio ya resueltos .
export interface PrestacionConSocio extends PrestacionFacturaDetalle {
  cod_medico: string;
  nombreSocio: string | null;
  matriculaSocio: number | null;
  // Solo en el equipo (ayudante/pediatra/gastos): el tipo de su cabeza. En los resúmenes por tipo el
  // equipo cuenta con la cabeza, igual que en el exportable.
  tipoCabeza?: Tipo | null;
}

// Acciones de una fila.
export interface FilaAcciones {
  onToggleRevisado: (p: PrestacionConSocio) => void;
  onEditar: (p: PrestacionConSocio) => void;
  onReplicar: (p: PrestacionConSocio) => void;
  onMover: (p: PrestacionConSocio, direccion: "siguiente" | "anterior") => void;
  onEliminar: (p: PrestacionConSocio) => void;
}
const tipoPrestadorClass = (t: string | null): string => {
  switch (t) {
    case "Medico":   return styles.tipoPrestadorMedico;
    case "Ayudante": return styles.tipoPrestadorAyudante;
    case "Gastos":   return styles.tipoPrestadorGastos;
    case "Pediatra": return styles.tipoPrestadorPediatra;
    default:         return "";
  }
};

const tipoClass = (t: Tipo | null): string => {
  switch (t) {
    case "Consulta":               return styles.tipoConsulta;
    case "Practica":               return styles.tipoPractica;
    case "Honorarios individuales": return styles.tipoHonorarios;
    case "Sanatorio":              return styles.tipoSanatorio;
    default:                       return "";
  }
};
const muted = <span className={styles.mutedText}>—</span>;

const renderCelda = (p: PrestacionConSocio, col: ColumnaVista) => {
  switch (col) {
    case "autorizacion":
      return <td key={col}>{p.autorizacion || muted}</td>;
    case "fecha":
      return (
        <td key={col}>
          {fmtFecha(p.fecha_practica)}
          {p.fecha_prescripcion && (
            <span className={styles.prescripcion} title="Fecha de prescripción">Presc. {fmtFecha(p.fecha_prescripcion)}</span>
          )}
        </td>
      );
    case "codigo":
      return <td key={col}><span className={styles.codeCell}>{p.codigo ?? "—"}</span></td>;
    case "via":
      return (
        <td key={col}>
          {p.via ? (
            <span
              className={`${styles.viaBadge} ${p.via === "L" ? styles.viaLaparoscopica : ""}`}
              title={viaLabel(p.via)}
            >
              {p.via}
            </span>
          ) : muted}
        </td>
      );
    case "nro_afiliado":
      return <td key={col}>{p.nro_afiliado || muted}</td>;
    case "paciente":
      // Hay afiliados cargados sólo con el número: sin nombre, se muestra el número.
      return <td key={col}>{p.nombre_paciente || p.nro_afiliado || muted}</td>;
    case "cantidad":
      return (
        <td key={col}>
          <div className={styles.cantidadCell}>
            <span className={styles.cantidadMain}>Cant. {p.cantidad ?? "—"}</span>
            <span className={styles.cantidadSub}>Sesión {p.sesion ?? "—"}</span>
          </div>
        </td>
      );
    case "porcentaje":
      return <td key={col}>{p.porcentaje != null ? `${p.porcentaje}%` : "—"}</td>;
    case "honorarios":
      // En la fila del ayudante se muestra lo que cobra (se guarda en `ayudante`, con honorarios en 0).
      return (
        <td key={col}>
          <span className={styles.moneyCell}>
            {formatMoney(p.tipo_prestador === "Ayudante" ? p.ayudante : p.honorarios)}
          </span>
        </td>
      );
    case "gastos":
      return <td key={col}><span className={styles.moneyCell}>{formatMoney(p.gastos)}</span></td>;
    case "tipo_prestador":
      return (
        <td key={col}>
          {p.tipo_prestador ? (
            <span
              className={`${styles.tipoPrestadorBadge} ${tipoPrestadorClass(p.tipo_prestador)}`}
              title={p.tipo_prestador}
            >
              {TIPO_PRESTADOR_ABREV[p.tipo_prestador] ?? p.tipo_prestador}
            </span>
          ) : muted}
        </td>
      );
    case "coseguro":
      return <td key={col}><span className={styles.moneyCell}>{formatMoney(p.coseguro)}</span></td>;
    case "valor_unitario":
      // Honorarios + gastos − coseguro (el total es esto × cantidad × sesión); el
      // ayudante cobra un único monto aparte.
      return (
        <td key={col}>
          {p.tipo_prestador === "Ayudante"
            ? muted
            : <span className={styles.moneyCell}>{formatMoney(parseMoney(p.honorarios) + parseMoney(p.gastos) - parseMoney(p.coseguro))}</span>}
        </td>
      );
    case "subtotal":
      return <td key={col}><span className={styles.subtotalCell}>{formatMoney(p.subtotal)}</span></td>;
    case "tipo":
      return (
        <td key={col}>
          {p.tipo ? (
            <span className={`${styles.tipoBadge} ${tipoClass(p.tipo)}`} title={TIPO_LABEL[p.tipo] ?? p.tipo}>
              {TIPO_ABREV[p.tipo] ?? p.tipo}
            </span>
          ) : muted}
        </td>
      );
    case "documentos": {
      // Sólo lectura: los documentos se gestionan desde la edición de la prestación.
      const n = p.documentos_count ?? 0;
      if (n > 0) {
        return <td key={col}><span className={`${styles.docChip} ${styles.docChipOk}`}>{n} archivo{n === 1 ? "" : "s"}</span></td>;
      }
      return (
        <td key={col}>
          {p.requiere_documentacion ? <span className={`${styles.docChip} ${styles.docChipFalta}`}>Falta</span> : muted}
        </td>
      );
    }
    default:
      return null;
  }
};

interface Props {
  p: PrestacionConSocio;
  columnas: ColumnaVista[];
  acciones: FilaAcciones;
  busy: boolean;
  // Un complemento (version > 1) es una factura para un período ya cerrado y enviado: mover sus prestaciones a otro período no tiene sentido.
  esComplemento: boolean;
  // false si la factura está cerrada: no se puede tocar nada, así que no hay columna de acciones.
  conAcciones: boolean;
  // Integrante del equipo, indentado bajo la cabeza (es una fila completa, con sus acciones).
  indent?: boolean;
  ultimoDelEquipo?: boolean;
  equipoHead?: boolean;
  // La clínica (si la hay) va como etiqueta en la celda del socio.
  clinicaInline?: boolean;
  // Clases extra para la fila.
  className?: string;
}

function FilaPrestacion({
  p, columnas, acciones, busy, esComplemento, conAcciones, indent, ultimoDelEquipo, equipoHead, clinicaInline, className,
}: Props) {
  const editable = p.estado === "A";
  return (
    <tr
      data-prestacion-id={p.id}
      className={[
        comun.dataRow,
        p.revisado ? styles.rowRevisada : "",
        p.estado === "X" ? styles.rowAnulada : "",
        indent ? styles.equipoPreviewRow : "",
        ultimoDelEquipo ? styles.equipoPreviewRowLast : "",
        equipoHead ? styles.equipoGrupoHeadRow : "",
        className ?? "",
      ].filter(Boolean).join(" ")}
    >
      {columnas.includes("id") && <td className={styles.idCell}>{p.id}</td>}
      <td>
        <div className={styles.socioCell}>
          <span className={styles.socioNro}>
            {p.cod_medico}
            {p.matriculaSocio != null && <span className={styles.socioMatricula}> - {p.matriculaSocio}</span>}
          </span>
          <span className={styles.socioNombre}>{p.nombreSocio ?? "—"}</span>
          {clinicaInline && p.cod_clinica != null && p.tipo !== "Sanatorio" && (
            <span className={styles.clinicaTag}>Clínica {p.nombre_clinica ?? p.cod_clinica}</span>
          )}
        </div>
      </td>
      {columnas.map((c) => renderCelda(p, c))}
      {conAcciones && <td>
        <AccionesPrestacion
          revisado={p.revisado}
          editable={editable}
          busy={busy}
          esComplemento={esComplemento}
          onToggleRevisado={() => acciones.onToggleRevisado(p)}
          onEditar={() => acciones.onEditar(p)}
          onReplicar={() => acciones.onReplicar(p)}
          onMover={(direccion) => acciones.onMover(p, direccion)}
          onEliminar={() => acciones.onEliminar(p)}
        />
      </td>}
    </tr>
  );
}

// Con cientos/miles de filas, re-renderizar todas por cada tilde o acción era lo que trababa la pantalla.
export default React.memo(FilaPrestacion);
