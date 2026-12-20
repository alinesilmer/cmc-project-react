import { useState } from "react";
import { Pencil, UserPlus, Users } from "lucide-react";

import BotonAccion from "@/app/components/ui/BotonAccion/BotonAccion";
import Button from "@/app/components/ui/Button/Button";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import { useSecretarias } from "@/app/features/secretarias/useSecretarias";
import type { PermisoDelegable, Secretaria, SecretariaConClave } from "@/app/features/secretarias/secretarias.types";
import type { SeccionProps } from "../SeccionProps";
import ClaveProvisoriaDialogo from "./ClaveProvisoriaDialogo";
import SecretariaDialogo from "./SecretariaDialogo";
import s from "./Secretarias.module.scss";

type Props = Pick<SeccionProps, "tituloSeccion" | "seccionAbierta"> & {
  medicoId: number;
  /** Puede dar de alta y modificar; si no, sólo las ve. */
  puedeGestionar: boolean;
  /** Las gestiona el Colegio y no el propio médico. */
  porElColegio: boolean;
};

type Dialogo = { tipo: "nueva" } | { tipo: "editar"; secretaria: Secretaria } | { tipo: "clave"; resultado: SecretariaConClave };

function Estado({ secretaria }: { secretaria: Secretaria }) {
  if (!secretaria.activa) return <span className={`${s.estado} ${s.baja}`}>De baja</span>;
  if (secretaria.debe_cambiar_password) return <span className={`${s.estado} ${s.pendiente}`}>Todavía no entró</span>;
  return <span className={`${s.estado} ${s.activa}`}>Activa</span>;
}

function Permisos({ secretaria, disponibles }: { secretaria: Secretaria; disponibles: PermisoDelegable[] }) {
  const nombres = disponibles.filter((p) => secretaria.permisos.includes(p.codigo)).map((p) => p.descripcion);
  if (nombres.length === 0) return <span className={s.sinPermisos}>Sin permisos delegados</span>;
  return (
    <ul className={s.permisos}>
      {nombres.map((n) => (
        <li key={n} className={s.permiso}>
          {n}
        </li>
      ))}
    </ul>
  );
}

/** «Secretarias asociadas» del legajo: quiénes operan por el médico y qué les delegó. */
export default function SeccionSecretarias({ medicoId, puedeGestionar, porElColegio, tituloSeccion, seccionAbierta }: Props) {
  const abierta = seccionAbierta("secretarias");
  // No se pide nada mientras el bloque está cerrado.
  const { datos, cargando, huboError, recargar } = useSecretarias(medicoId, abierta);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);

  const cambio = (clave?: SecretariaConClave) => {
    void recargar();
    setDialogo(clave ? { tipo: "clave", resultado: clave } : null);
  };

  const llena = datos != null && datos.secretarias.length >= datos.maximo;

  return (
    <>
      {tituloSeccion("secretarias", Users, "Secretarias asociadas", { marginTop: 24 })}
      {abierta && (
        <div>
          {cargando && <Cargando size={22} tono="marca" aria-label="Cargando secretarias…" />}
          {huboError && <p className={s.vacio}>No se pudieron cargar.</p>}
          {datos && datos.secretarias.length === 0 && <p className={s.vacio}>No tiene secretarias.</p>}
          {datos && datos.secretarias.length > 0 && (
            <ul className={s.lista}>
              {datos.secretarias.map((sec) => (
                <li key={sec.id} className={s.fila}>
                  <div className={s.quien}>
                    <span className={s.nombre}>{sec.nombre}</span>
                    <span className={s.socio}>{sec.usuario}</span>
                  </div>
                  <Permisos secretaria={sec} disponibles={datos.permisos_disponibles} />
                  <Estado secretaria={sec} />
                  {puedeGestionar && (
                    <BotonAccion icono={Pencil} etiqueta="Editar" onClick={() => setDialogo({ tipo: "editar", secretaria: sec })} />
                  )}
                </li>
              ))}
            </ul>
          )}
          {datos && puedeGestionar && (
            <div className={s.pie}>
              <Button variant="primary" leftIcon={<UserPlus size={18} />} disabled={llena} onClick={() => setDialogo({ tipo: "nueva" })}>
                Agregar secretaria
              </Button>
              {llena && <span className={s.tope}>Máximo {datos.maximo}.</span>}
            </div>
          )}
        </div>
      )}

      {datos && (dialogo?.tipo === "nueva" || dialogo?.tipo === "editar") && (
        <SecretariaDialogo
          medicoId={medicoId}
          porElColegio={porElColegio}
          secretaria={dialogo.tipo === "editar" ? dialogo.secretaria : undefined}
          disponibles={datos.permisos_disponibles}
          onClose={() => setDialogo(null)}
          onCambio={cambio}
        />
      )}
      {dialogo?.tipo === "clave" && <ClaveProvisoriaDialogo resultado={dialogo.resultado} onClose={() => setDialogo(null)} />}
    </>
  );
}
