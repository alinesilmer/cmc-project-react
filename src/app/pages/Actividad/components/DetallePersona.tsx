import { formatoNumero, formatoPesosEnteros } from "@/app/shared/lib/formatos";

import type { Movimiento, Persona } from "../actividad.types";
import Feed from "./Feed";
import s from "./DetallePersona.module.scss";

type Props = {
  persona: Persona;
  movimientos: Movimiento[];
  total: number;
};

/** Lo que hizo una persona: los totales del período y sus últimos movimientos. */
export default function DetallePersona({ persona, movimientos, total }: Props) {
  return (
    <div className={s.detalle}>
      <div className={s.cifras}>
        <div>
          <b>{formatoNumero.format(total)}</b>
          <span>Acciones</span>
        </div>
        <div>
          <b>{formatoPesosEnteros.format(persona.importeCargas)}</b>
          <span>En prestaciones cargadas</span>
        </div>
        <div>
          <b>{formatoPesosEnteros.format(persona.importeCierres)}</b>
          <span>En facturas cerradas</span>
        </div>
      </div>
      <div className={s.feed}>
        {movimientos.length > 0 ? (
          <Feed movimientos={movimientos} conPersona={false} porPagina={10} />
        ) : (
          <p className={s.nada}>Sin movimientos entre los últimos del Colegio</p>
        )}
      </div>
    </div>
  );
}
