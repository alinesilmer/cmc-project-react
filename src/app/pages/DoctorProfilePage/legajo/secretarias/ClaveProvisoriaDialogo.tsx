import { KeyRound } from "lucide-react";

import Button from "@/app/components/ui/Button/Button";
import CopyButton from "@/app/components/ui/CopyButton/CopyButton";
import Dialogo, { DialogoAviso, DialogoDatos } from "@/app/components/ui/Dialogo/Dialogo";
import type { SecretariaConClave } from "@/app/features/secretarias/secretarias.types";
import s from "./Secretarias.module.scss";

const fmtVence = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

type Props = {
  resultado: SecretariaConClave;
  onClose: () => void;
};

/** La contraseña provisoria de una secretaria, una sola vez, para dictársela. */
export default function ClaveProvisoriaDialogo({ resultado, onClose }: Props) {
  const { secretaria, password_provisoria, vence, horas_vigencia } = resultado;
  // Sin cruz ni clic afuera: cerrarlo sin querer pierde la contraseña, que no se vuelve a mostrar.
  return (
    <Dialogo
      titulo="Contraseña provisoria"
      icono={KeyRound}
      acciones={
        <Button variant="primary" onClick={onClose}>
          Listo
        </Button>
      }
    >
      <p>
        Dásela a <strong>{secretaria.nombre}</strong>. Entra con este usuario y elige una clave nueva.
      </p>
      <div className={s.clave}>
        <code aria-label="Contraseña provisoria">{password_provisoria}</code>
        <CopyButton value={password_provisoria} label="Contraseña" />
      </div>
      <DialogoDatos
        filas={[
          { rotulo: "Usuario", valor: <code>{secretaria.usuario}</code> },
          { rotulo: "Vence", valor: `${fmtVence(vence)} (en ${horas_vigencia} h)` },
        ]}
      />
      <DialogoAviso>Es la única vez que se muestra. Si se pierde o vence, renovala.</DialogoAviso>
    </Dialogo>
  );
}
