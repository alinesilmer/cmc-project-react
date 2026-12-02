import { History } from "lucide-react";

import Cargando from "@/app/components/ui/Cargando/Cargando";
import Vacio from "@/app/components/ui/Vacio/Vacio";
import { formatoNumero } from "@/app/shared/lib/formatos";

import type { Movimiento, Persona } from "../actividad.types";
import Feed from "./Feed";
import Metricas from "./Metricas";
import s from "./Movimientos.module.scss";

type Props = {
  visibles: Movimiento[];
  personas: Persona[];
  cargando: boolean;
};

/** Solapa «Movimientos»: lo que pasó, a la izquierda, y las métricas a la derecha. */
export default function Movimientos({ visibles, personas, cargando }: Props) {
  return (
    <div className={s.zona}>
      <section className={s.caja}>
        <header>
          <h2>Movimientos</h2>
          <span>{formatoNumero.format(visibles.length)}</span>
        </header>
        {cargando && <Cargando tono="marca" size={28} aria-label="Cargando" />}
        {!cargando && visibles.length === 0 && <Vacio icono={History}>Sin movimientos ese día</Vacio>}
        {visibles.length > 0 && <Feed movimientos={visibles} />}
      </section>
      <Metricas movimientos={visibles} personas={personas} />
    </div>
  );
}
