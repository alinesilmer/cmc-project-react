import { useState } from "react";
import { Pencil } from "lucide-react";

import Button from "@/app/components/ui/Button/Button";
import CampoFecha from "@/app/components/ui/CampoFecha/CampoFecha";
import Dialogo, { DialogoAviso, DialogoCampo } from "@/app/components/ui/Dialogo/Dialogo";
import { ErrorAccion } from "@/app/components/ui/ResultadoAccion/ResultadoAccion";
import { abrirAdjunto } from "@/app/shared/lib/archivos";
import { comoErrorApi, mensajeDeError } from "@/app/shared/lib/httpErrors";
import { deleteMedicoDocumento, updateMedicoEspecialidad, uploadDocumento } from "../api";
import type { CambiosEspecialidad, DoctorEspecialidad, Option } from "../api";
import styles from "../DoctorProfilePage.module.scss";

type Props = {
  medicoId: string;
  especialidad: DoctorEspecialidad;
  /** Las que ya tiene el socio: no se ofrecen, salvo la que se está editando. */
  adheridas: DoctorEspecialidad[];
  opciones: Option[];
  onClose: () => void;
  onGuardada: () => void;
};

/** Edita todos los datos de una especialidad adherida. Manda sólo lo que cambió; lo que se borra va en `null`. */
export default function EditarEspecialidadModal({ medicoId, especialidad, adheridas, opciones, onClose, onGuardada }: Props) {
  const idActual = String(especialidad.id);
  const tieneAdjunto = especialidad.adjunto_id != null;

  const [espId, setEspId] = useState(idActual);
  const [resolucion, setResolucion] = useState(especialidad.n_resolucion ?? "");
  const [fecha, setFecha] = useState(especialidad.fecha_resolucion ?? "");
  const [quitarAdjunto, setQuitarAdjunto] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const ocupadas = new Set(adheridas.map((e) => String(e.id)));
  const elegibles = opciones.filter((o) => o.id === idActual || !ocupadas.has(o.id));
  // Una especialidad que ya no está en el catálogo igual se tiene que ver elegida.
  if (!elegibles.some((o) => o.id === idActual)) {
    elegibles.unshift({ id: idActual, label: especialidad.nombre ?? `ID ${idActual}` });
  }

  const cambios: CambiosEspecialidad = {};
  if (espId !== idActual) cambios.id_colegio = Number(espId);
  if (resolucion.trim() !== (especialidad.n_resolucion ?? "")) cambios.n_resolucion = resolucion.trim() || null;
  if (fecha !== (especialidad.fecha_resolucion ?? "")) cambios.fecha_resolucion = fecha || null;
  if (quitarAdjunto && !archivo) cambios.adjunto_id = null;
  const hayCambios = archivo !== null || Object.keys(cambios).length > 0;

  const guardar = async () => {
    setError("");
    setOcupado(true);
    let subido: number | null = null;
    try {
      if (archivo) {
        subido = await uploadDocumento(medicoId, archivo);
        cambios.adjunto_id = subido;
      }
      await updateMedicoEspecialidad(medicoId, especialidad.id, cambios);
      onGuardada();
    } catch (e) {
      // Si la API rechazó el cambio, el archivo recién subido no quedó en ningún lado: se borra.
      const status = comoErrorApi(e).response?.status ?? 0;
      if (subido !== null && status >= 400 && status < 500) {
        await deleteMedicoDocumento(medicoId, subido).catch(() => undefined);
      }
      setError(mensajeDeError(e, "No se pudo guardar la especialidad."));
      setOcupado(false);
    }
  };

  const verAdjunto = () => {
    setError("");
    abrirAdjunto(especialidad.adjunto_url).catch((e: Error) => setError(e.message));
  };

  return (
    <Dialogo
      titulo="Editar especialidad"
      icono={Pencil}
      ancho="medio"
      onClose={ocupado ? undefined : onClose}
      acciones={
        <>
          <Button variant="ghost" onClick={onClose} disabled={ocupado}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={guardar} disabled={ocupado || !hayCambios} aria-busy={ocupado}>
            {ocupado ? "Guardando…" : "Guardar cambios"}
          </Button>
        </>
      }
    >
      <DialogoCampo rotulo="Especialidad" htmlFor="editar-esp">
        <select id="editar-esp" value={espId} onChange={(e) => setEspId(e.target.value)} disabled={ocupado}>
          {elegibles.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </DialogoCampo>
      {espId !== idActual && (
        <DialogoAviso>
          La especialidad define qué códigos puede facturar el socio. El cambio vale para lo que se cargue de
          ahora en adelante; lo ya facturado no se modifica.
        </DialogoAviso>
      )}

      <DialogoCampo rotulo="N° de resolución" htmlFor="editar-esp-resolucion">
        <input
          id="editar-esp-resolucion"
          value={resolucion}
          onChange={(e) => setResolucion(e.target.value)}
          placeholder="Ej: 12345/2024"
          disabled={ocupado}
        />
      </DialogoCampo>

      <DialogoCampo rotulo="Fecha de resolución" htmlFor="editar-esp-fecha">
        <CampoFecha id="editar-esp-fecha" value={fecha} onChange={setFecha} disabled={ocupado} />
      </DialogoCampo>

      {tieneAdjunto && (
        <DialogoCampo rotulo="Adjunto actual">
          <div className={styles.docActions}>
            {especialidad.adjunto_url ? (
              <Button size="sm" variant="secondary" onClick={verAdjunto}>
                Ver adjunto
              </Button>
            ) : (
              <span className={styles.muted}>El archivo ya no está disponible.</span>
            )}
            {!archivo && (
              <Button size="sm" variant="ghost" onClick={() => setQuitarAdjunto((q) => !q)} disabled={ocupado}>
                {quitarAdjunto ? "No quitar" : "Quitar adjunto"}
              </Button>
            )}
          </div>
        </DialogoCampo>
      )}
      {tieneAdjunto && (quitarAdjunto || archivo) && (
        <DialogoAviso>
          Al guardar, el adjunto actual {archivo ? "se reemplaza por el nuevo" : "se quita de la especialidad"}. El
          archivo anterior no se borra: queda en la pestaña Documentos.
        </DialogoAviso>
      )}

      <DialogoCampo
        rotulo={tieneAdjunto ? "Reemplazar por (PDF/JPG/PNG)" : "Adjunto (PDF/JPG/PNG)"}
        htmlFor="editar-esp-archivo"
      >
        <input
          id="editar-esp-archivo"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
          disabled={ocupado}
        />
      </DialogoCampo>

      {error && <ErrorAccion>{error}</ErrorAccion>}
    </Dialogo>
  );
}
