import { useState } from "react";
import { UserPlus, UserRound } from "lucide-react";

import Button from "@/app/components/ui/Button/Button";
import Dialogo, { DialogoAviso, DialogoCampo } from "@/app/components/ui/Dialogo/Dialogo";
import {
  actualizarSecretaria,
  cambiarEstadoSecretaria,
  crearSecretaria,
  renovarClaveSecretaria,
} from "@/app/features/secretarias/secretarias.api";
import type {
  PermisoDelegable,
  Secretaria,
  SecretariaConClave,
} from "@/app/features/secretarias/secretarias.types";
import { useConfirmacion } from "@/app/hooks/useConfirmacion";
import { mensajeDeError } from "@/app/shared/lib/httpErrors";
import s from "./Secretarias.module.scss";

const NOMBRE_MAX = 40;

/** Un nombre de persona: letras, espacios, guion, apóstrofe y punto. De él sale el usuario. */
const SOLO_NOMBRE = /[^\p{L} .'-]/gu;

/** Sin espacios al principio ni dobles mientras escribe. */
const ordenarEspacios = (v: string) => v.replace(/^\s+/, "").replace(/\s{2,}/g, " ");

type Props = {
  /** Médico al que pertenece; el alta lo manda sólo si no es el propio. */
  medicoId: number;
  /** Quien da el alta es el Colegio y no el propio médico. */
  porElColegio: boolean;
  /** Sin esto es un alta nueva. */
  secretaria?: Secretaria;
  disponibles: PermisoDelegable[];
  onClose: () => void;
  /** Hubo un cambio. `clave` viene si se generó una contraseña provisoria, que hay que mostrar. */
  onCambio: (clave?: SecretariaConClave) => void;
};

/** Alta o edición de una secretaria: quién es y qué puede hacer. */
export default function SecretariaDialogo({ medicoId, porElColegio, secretaria, disponibles, onClose, onCambio }: Props) {
  const [nombre, setNombre] = useState(secretaria?.nombre ?? "");
  const [dni, setDni] = useState("");
  const [permisos, setPermisos] = useState<Set<string>>(new Set(secretaria?.permisos ?? []));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const { pedir, modal } = useConfirmacion();

  const alternar = (codigo: string) =>
    setPermisos((previos) => {
      const siguientes = new Set(previos);
      if (!siguientes.delete(codigo)) siguientes.add(codigo);
      return siguientes;
    });

  // Corre una acción de la API: bloquea los botones, muestra el error y, si sale bien, avisa al padre.
  const correr = async (accion: () => Promise<SecretariaConClave | Secretaria>, fallo: string) => {
    setError("");
    setOcupado(true);
    try {
      const res = await accion();
      onCambio("password_provisoria" in res ? res : undefined);
    } catch (e) {
      setError(mensajeDeError(e, fallo));
      setOcupado(false);
    }
  };

  const guardar = () => {
    const limpio = nombre.trim();
    if (!limpio) return setError("Ingresá el nombre.");
    if (!/^\p{L}/u.test(limpio)) return setError("El nombre sólo puede tener letras.");
    if (!secretaria && limpio.split(" ").filter((p) => p.length >= 2).length < 2) {
      return setError("Ingresá nombre y apellido. Ej: Ana Pérez");
    }
    if (!secretaria && dni && !/^\d{7,8}$/.test(dni)) return setError("El DNI tiene 7 u 8 números.");
    const lista = [...permisos];
    if (secretaria) {
      void correr(() => actualizarSecretaria(secretaria.id, { nombre: limpio, permisos: lista }), "No se pudo guardar.");
    } else {
      void correr(
        () =>
          crearSecretaria({
            ...(porElColegio ? { medico_id: medicoId } : {}),
            nombre: limpio,
            ...(dni ? { dni } : {}),
            permisos: lista,
          }),
        "No se pudo dar de alta.",
      );
    }
  };

  const renovar = () =>
    secretaria &&
    pedir(
      { titulo: "Renovar contraseña", mensaje: "Se genera una provisoria y se cierran todas sus sesiones.", confirmar: "Renovar" },
      () => void correr(() => renovarClaveSecretaria(secretaria.id), "No se pudo renovar la contraseña."),
    );

  const cambiarEstado = () => {
    if (!secretaria) return;
    if (!secretaria.activa) return void correr(() => cambiarEstadoSecretaria(secretaria.id, true), "No se pudo reactivar.");
    pedir(
      { titulo: "Dar de baja", mensaje: "Se le corta la sesión en el momento. Podés reactivarla cuando quieras.", confirmar: "Dar de baja" },
      () => void correr(() => cambiarEstadoSecretaria(secretaria.id, false), "No se pudo dar de baja."),
    );
  };

  return (
    <>
      <Dialogo
        titulo={secretaria ? "Secretaria" : "Nueva secretaria"}
        icono={secretaria ? UserRound : UserPlus}
        ancho="medio"
        onClose={ocupado ? undefined : onClose}
        acciones={
          <>
            {secretaria && (
              <span className={s.izquierda}>
                <Button variant="ghost" onClick={renovar} disabled={ocupado}>
                  Renovar contraseña
                </Button>{" "}
                <Button variant={secretaria.activa ? "danger" : "success"} onClick={cambiarEstado} disabled={ocupado}>
                  {secretaria.activa ? "Dar de baja" : "Reactivar"}
                </Button>
              </span>
            )}
            <Button variant="ghost" onClick={onClose} disabled={ocupado}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={guardar} disabled={ocupado} aria-busy={ocupado}>
              {ocupado ? "Guardando…" : secretaria ? "Guardar" : "Dar de alta"}
            </Button>
          </>
        }
      >
        <DialogoCampo rotulo="Nombre y apellido" htmlFor="secretaria-nombre">
          <input
            id="secretaria-nombre"
            type="text"
            maxLength={NOMBRE_MAX}
            value={nombre}
            onChange={(e) => setNombre(ordenarEspacios(e.target.value.replace(SOLO_NOMBRE, "")))}
            placeholder="Ej: Ana Pérez"
            autoComplete="off"
            autoFocus
          />
          <span className={s.ejemplo}>Nombre y apellido, sólo letras. Con eso se arma su usuario.</span>
        </DialogoCampo>

        {!secretaria && (
          <DialogoCampo rotulo="DNI (opcional)" htmlFor="secretaria-dni">
            <input
              id="secretaria-dni"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={dni}
              onChange={(e) => setDni(e.target.value.replace(/\D/g, ""))}
            />
          </DialogoCampo>
        )}

        <DialogoCampo rotulo="Además puede ver">
          <fieldset className={s.checks}>
            {disponibles.map((p) => {
              const marcado = permisos.has(p.codigo);
              const bloqueado = !p.otorgable && !marcado;
              return (
                <label key={p.codigo} className={`${s.check} ${bloqueado ? s.checkOff : ""}`}>
                  <input type="checkbox" checked={marcado} disabled={bloqueado || ocupado} onChange={() => alternar(p.codigo)} />
                  <span>
                    {p.descripcion}
                    {bloqueado && <span className={s.checkNota}>Este permiso no lo tiene el médico.</span>}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </DialogoCampo>

        {error && <DialogoAviso tono="peligro">{error}</DialogoAviso>}
      </Dialogo>
      {modal}
    </>
  );
}
