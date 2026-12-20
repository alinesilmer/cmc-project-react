import { Pencil } from "lucide-react";
import Button from "@/app/components/ui/Button/Button";
import { usePermisos } from "@/app/auth/usePermisos";
import styles from "../DoctorProfilePage.module.scss";
import { camposEdicion } from "./camposEdicion";
import type { LegajoDatos } from "./useLegajoDatos";
import type { DoctorProfileX } from "./legajo.types";
import type { Reportar } from "./reportar";
import { crearTituloSeccion } from "./tituloSeccion";
import SeccionImpositivos from "./SeccionImpositivos";
import SeccionPersonales from "./SeccionPersonales";
import SeccionProfesionales from "./SeccionProfesionales";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import { useAuth } from "@/app/auth/useAuth";
import { isSecretaria, ROL_MEDICO } from "@/app/auth/roles";
import SeccionSecretarias from "./secretarias/SeccionSecretarias";

type Props = {
  data: DoctorProfileX;
  readOnly: boolean;
  editaSuLegajo: boolean;
  edicion: LegajoDatos;
  reportar: Reportar;
};

export default function TabDatos({ data, readOnly, editaSuLegajo, edicion, reportar }: Props) {
  const { can } = usePermisos();
  const { user } = useAuth();
  const { isEditing, saving, draft, setField, seccionAbierta, alternarSeccion } = edicion;
  const campos = camposEdicion(draft, setField);
  const tituloSeccion = crearTituloSeccion(seccionAbierta, alternarSeccion);
  const seccion = { data, readOnly, isEditing, campos, reportar, tituloSeccion, seccionAbierta };

  // Las secretarias son del médico: él las gestiona y el Colegio las mira o las gestiona. Una secretaria no ve las suyas ni las de nadie.
  const esPropio = user?.id != null && user.id === data.id;
  const esMedicoElLegajo = data.rol == null || data.rol === ROL_MEDICO;
  const veSecretarias = !isSecretaria(user) && esMedicoElLegajo && (esPropio || can("medico:leer"));
  const gestionaSecretarias = esPropio || can("medico:editar");

  return (
    <>
      {((!readOnly && can("medico:editar")) || editaSuLegajo) && (
        <BotonPlano
          type="button"
          className={styles.editPencil}
          aria-label={isEditing ? "Cancelar edición" : "Editar"}
          title={isEditing ? "Cancelar edición" : "Editar"}
          onClick={edicion.alternarEdicion}
        >
          <Pencil size={16} />
        </BotonPlano>
      )}

      <SeccionPersonales {...seccion} />
      <SeccionProfesionales {...seccion} />
      <SeccionImpositivos {...seccion} />
      {veSecretarias && (
        <SeccionSecretarias
          medicoId={data.id}
          puedeGestionar={gestionaSecretarias}
          porElColegio={!esPropio}
          tituloSeccion={tituloSeccion}
          seccionAbierta={seccionAbierta}
        />
      )}

      {isEditing && (
        <div className={styles.editActions}>
          <Button variant="primary" disabled={saving} onClick={edicion.guardar}>
            {saving ? "Guardando…" : "Guardar cambios"}
          </Button>
          <Button variant="ghost" onClick={edicion.cancelarEdicion}>
            Cancelar
          </Button>
        </div>
      )}
    </>
  );
}
