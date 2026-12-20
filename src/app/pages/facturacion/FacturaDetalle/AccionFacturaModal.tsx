import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, LockOpen, X } from "lucide-react";

import { archivarFactura, desarchivarFactura, fetchAccionesFactura, reabrirFactura } from "../api";
import { detailMessage, type AccionFactura, type AccionesFacturaResponse, type FacturaDetalleResponse } from "../types";
import { formatMoney } from "../money";
import base from "../components/ConfirmActionModal.module.scss";
import styles from "./AccionFacturaModal.module.scss";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import MarcoModal from "@/app/components/ui/MarcoModal/MarcoModal";
import { useAppSnackbar } from "@/app/hooks/useAppSnackbar";
import { comoErrorApi } from "@/app/shared/lib/httpErrors";

const TEXTOS: Record<AccionFactura, {
  titulo: string; boton: string; hecho: string; icono: typeof Archive; explicacion: string; peligro?: boolean;
}> = {
  reabrir: {
    titulo: "Reabrir factura",
    boton: "Reabrir",
    hecho: "Factura reabierta.",
    icono: LockOpen,
    explicacion: "La factura y sus prestaciones vuelven a quedar abiertas para el Colegio. Los médicos no pueden volver a cargar en ella. "
      + "Si ya se envió a la obra social o se pasó al sistema anterior, allá no cambia nada.",
  },
  archivar: {
    titulo: "Archivar factura",
    boton: "Archivar",
    hecho: "Factura archivada.",
    icono: Archive,
    explicacion: "La factura y sus prestaciones quedan fuera de circulación: no se exportan ni se pagan, y el médico deja de verlas. "
      + "Se puede crear otra para la misma obra social y período.",
    peligro: true,
  },
  desarchivar: {
    titulo: "Desarchivar factura",
    boton: "Desarchivar",
    hecho: "Factura desarchivada: quedó abierta.",
    icono: ArchiveRestore,
    explicacion: "La factura vuelve a quedar abierta, con las prestaciones que tenía al archivarla.",
  },
};

interface Props {
  accion: AccionFactura;
  detalle: FacturaDetalleResponse;
  onClose: () => void;
  /** La acción se hizo: hay que volver a pedir el detalle. */
  onHecho: () => void;
}

export default function AccionFacturaModal({ accion, detalle, onClose, onHecho }: Props) {
  const notify = useAppSnackbar();
  const textos = TEXTOS[accion];
  const Icono = textos.icono;
  const pideMotivo = accion !== "desarchivar";
  const [previa, setPrevia] = useState<AccionesFacturaResponse | null>(null);
  const [errorPrevia, setErrorPrevia] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Antes de confirmar: cuánto alcanza y si hay algo que lo impide.
  useEffect(() => {
    let vigente = true;
    fetchAccionesFactura(detalle.id_factura)
      .then((r) => { if (vigente) setPrevia(r); })
      .catch((e) => {
        const d = comoErrorApi(e)?.response?.data?.detail;
        if (vigente) setErrorPrevia(d ? detailMessage(d) : "No se pudo consultar la factura.");
      });
    return () => { vigente = false; };
  }, [detalle.id_factura]);

  // La factura pudo cambiar en otra pantalla: la acción que ofrece el servidor manda.
  const cambio = !!previa && previa.accion !== accion;
  const bloqueos = cambio ? ["La factura cambió de estado. Recargá la página."] : previa?.bloqueos ?? [];
  const valido = !!previa && bloqueos.length === 0 && (!pideMotivo || motivo.trim().length > 0);

  const confirmar = async () => {
    if (!valido || enviando) return;
    setEnviando(true);
    try {
      if (accion === "reabrir") await reabrirFactura(detalle.id_factura, motivo.trim());
      else if (accion === "archivar") await archivarFactura(detalle.id_factura, motivo.trim());
      else await desarchivarFactura(detalle.id_factura);
      notify(textos.hecho, "success");
      onHecho();
      onClose();
    } catch (e) {
      const d = comoErrorApi(e)?.response?.data?.detail;
      notify(d ? detailMessage(d) : "No se pudo completar la acción.", "error");
      setEnviando(false);
    }
  };

  return (
    <MarcoModal
      onClose={enviando ? undefined : onClose}
      className={`${base.modal} ${styles.modal}`}
      aria-labelledby="accion-factura-titulo"
    >
      <div className={base.header}>
        <span className={`${base.headerIcon} ${textos.peligro ? base.headerIconDanger : ""}`}>
          <Icono size={18} />
        </span>
        <h2 id="accion-factura-titulo" className={base.title}>{textos.titulo} N.º {detalle.id_factura}</h2>
        <BotonPlano type="button" className={base.closeBtn} onClick={onClose} aria-label="Cerrar" disabled={enviando}>
          <X size={16} />
        </BotonPlano>
      </div>

      <div className={base.body}>
        <p className={base.message}>
          <strong>{detalle.nombre_obra_social || `Obra social ${detalle.cod_obra}`}</strong> · {detalle.periodo_label || detalle.periodo}
          {previa && <> · {previa.cantidad} prestaci{previa.cantidad === 1 ? "ón" : "ones"} por {formatMoney(previa.importe_total)}</>}
        </p>
        <p className={base.message}>{textos.explicacion}</p>

        {!previa && !errorPrevia && <p className={base.message}>Consultando la factura…</p>}
        {errorPrevia && <p className={base.warningBox} role="alert">{errorPrevia}</p>}
        {bloqueos.length > 0 && (
          <ul className={styles.bloqueos} role="alert">
            {bloqueos.map((b) => <li key={b}>{b}</li>)}
          </ul>
        )}

        {pideMotivo && bloqueos.length === 0 && (
          <div className={styles.campo}>
            <label htmlFor="accion-factura-motivo" className={styles.label}>
              Motivo <span className={styles.requerido}>*</span>
            </label>
            <textarea
              id="accion-factura-motivo"
              className={styles.texto}
              maxLength={255}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              disabled={enviando}
              autoFocus
            />
          </div>
        )}
      </div>

      <div className={base.footer}>
        <BotonPlano type="button" className={base.btnGhost} onClick={onClose} disabled={enviando}>
          Cancelar
        </BotonPlano>
        <BotonPlano
          type="button"
          className={textos.peligro ? base.btnDanger : base.btnPrimary}
          onClick={confirmar}
          disabled={!valido || enviando}
        >
          {enviando ? "Procesando…" : textos.boton}
        </BotonPlano>
      </div>
    </MarcoModal>
  );
}
