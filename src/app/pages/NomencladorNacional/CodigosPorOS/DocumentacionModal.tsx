import { useEffect, useState } from "react";

import styles from "./CodigosPorOS.module.scss";
import SelectorDocumentacion from "./SelectorDocumentacion";
import {
  CONFIG_INICIAL,
  configCompleta,
  getDocumentacionCodigo,
  numerosDe,
  type ConfigDocumentacion,
} from "./documentacionMedicos.api";
import { accionCodigosOS } from "../nomenclador.api";
import type { AccionCodigosResult } from "../nomenclador.types";
import { detalleError } from "@/app/pages/NomencladorNacional/utiles";
import Button from "@/app/components/ui/Button/Button";
import Modal from "@/app/components/ui/Modal/Modal";

type Props = {
  os: number;
  /** Códigos sobre los que se aplica. Con uno solo se arranca con lo que ya tiene. */
  codigos: { nomenclador_id: number; codigo: string; requiere_documentacion: boolean }[];
  planes: number[];
  onClose: () => void;
  onHecho: (resultado: AccionCodigosResult) => void;
};

/** Activar la documentación digital en uno o varios códigos, eligiendo a quién se le pide. */
export default function DocumentacionModal({ os, codigos, planes, onClose, onHecho }: Props) {
  const unico = codigos.length === 1 ? codigos[0] : null;
  const [config, setConfig] = useState<ConfigDocumentacion | null>(unico?.requiere_documentacion ? null : CONFIG_INICIAL);
  const [incluirPlanes, setIncluirPlanes] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const aCargar = unico?.requiere_documentacion ? unico.nomenclador_id : null;
  useEffect(() => {
    if (aCargar == null) return;
    let vivo = true;
    getDocumentacionCodigo(os, aCargar)
      .then((d) => vivo && setConfig({ alcance: d.alcance, medicos: d.medicos }))
      .catch((e) => vivo && setError(detalleError(e, "No se pudo traer lo que tiene el código.")));
    return () => {
      vivo = false;
    };
  }, [os, aCargar]);

  async function guardar() {
    if (!config) return;
    setGuardando(true);
    setError(null);
    try {
      onHecho(await accionCodigosOS({
        obra_social_nro: os,
        nomenclador_ids: codigos.map((i) => i.nomenclador_id),
        accion: "activar_documentacion",
        documentacion_alcance: config.alcance,
        documentacion_medicos: numerosDe(config),
        incluir_planes: incluirPlanes,
      }));
    } catch (e) {
      setError(detalleError(e, "No se pudo guardar."));
      setGuardando(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={() => !guardando && onClose()}
      title={unico ? `Documentación digital · ${unico.codigo}` : `Documentación digital · ${codigos.length} códigos`}
      size="large"
    >
      <div className={styles.modalBody}>
        {!unico && <p className={styles.subtitulo}>Lo que elijas reemplaza lo que ya tengan los códigos seleccionados.</p>}
        {config ? <SelectorDocumentacion valor={config} onChange={setConfig} /> : !error && <p>Cargando…</p>}
        {planes.length > 0 && (
          <label className={styles.check}>
            <input type="checkbox" checked={incluirPlanes} onChange={(e) => setIncluirPlanes(e.target.checked)} />
            Aplicar también a los planes asociados ({planes.join(", ")})
          </label>
        )}
        {error && <div className={styles.error}>{error}</div>}
        <div className={styles.modalFooter}>
          <span className={styles.flex1} />
          <Button variant="ghost" onClick={onClose} disabled={guardando}>Cancelar</Button>
          <Button onClick={() => void guardar()} isLoading={guardando} disabled={!config || !configCompleta(config)}>
            Guardar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
