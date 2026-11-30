import { iniciales } from "../calculos";
import s from "./Avatar.module.scss";

const TONOS = [s.t0, s.t1, s.t2, s.t3];

/** El color sale del nombre, así la misma persona se ve igual en todas las listas. */
function tonoDe(nombre: string): string {
  let suma = 0;
  for (const letra of nombre) suma += letra.charCodeAt(0);
  return TONOS[suma % TONOS.length];
}

/** Círculo con las iniciales de la persona. */
export default function Avatar({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
  return (
    <span className={`${s.avatar} ${tonoDe(nombre)} ${grande ? s.grande : ""}`} aria-hidden="true">
      {iniciales(nombre)}
    </span>
  );
}
