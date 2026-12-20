import { UserRound } from "lucide-react";

import { useAuth } from "@/app/auth/useAuth";
import s from "./AvisoActuandoPor.module.scss";

/** Franja fija de la secretaria: todo lo que ve y carga es del médico por el que opera. */
export default function AvisoActuandoPor() {
  const { user } = useAuth();
  if (!user?.actua_por) return null;
  return (
    <p className={s.aviso} role="status">
      <UserRound size={16} aria-hidden="true" />
      <span>
        Operás por <strong>{user.actua_por.nombre}</strong>
      </span>
    </p>
  );
}
