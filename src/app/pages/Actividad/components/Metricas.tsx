import { formatoNumero } from "@/app/shared/lib/formatos";

import type { Movimiento, Persona } from "../actividad.types";
import { ETIQUETA, HORAS, nivel, porHora, porTipo, totalDe } from "../calculos";
import Avatar from "./Avatar";
import s from "./Metricas.module.scss";

const NIVELES = [s.n0, s.n1, s.n2, s.n3, s.n4];

type Props = {
  movimientos: Movimiento[];
  personas: Persona[];
};

/** Las tres cajas de la derecha: por tipo, horas pico y más activos. */
export default function Metricas({ movimientos, personas }: Props) {
  const tipos = porTipo(movimientos);
  const maxTipo = Math.max(1, tipos.carga, tipos.cierre);
  const horas = porHora(movimientos);
  const maxHora = Math.max(1, ...horas);
  const top = personas.slice(0, 5);
  const maxPersona = top[0] ? totalDe(top[0]) : 1;

  return (
    <aside className={s.lateral}>
      <section className={s.caja}>
        <h2>Por tipo</h2>
        {(["carga", "cierre"] as const).map((t) => (
          <div key={t} className={s.fila}>
            <span>{ETIQUETA[t]}</span>
            <div className={s.pista}>
              <i className={t === "carga" ? s.tipoCarga : s.tipoCierre} style={{ width: `${(tipos[t] / maxTipo) * 100}%` }} />
            </div>
            <b>{formatoNumero.format(tipos[t])}</b>
          </div>
        ))}
      </section>

      <section className={s.caja}>
        <h2>Horas pico</h2>
        <div className={s.horas}>
          {HORAS.map((h, i) => (
            <div key={h} title={`${h} h: ${horas[i]}`}>
              <i className={NIVELES[nivel(horas[i], maxHora)]} />
              <span>{h}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={s.caja}>
        <h2>Más activos</h2>
        {top.length === 0 && <p className={s.nada}>Sin actividad ese día</p>}
        {top.map((p) => (
          <div key={p.usuario} className={s.top}>
            <Avatar nombre={p.nombre} />
            <span className={s.nombre}>{p.nombre.split(" ")[0]}</span>
            <div className={s.pista}>
              <i className={s.tipoCarga} style={{ width: `${(totalDe(p) / maxPersona) * 100}%` }} />
            </div>
            <b>{formatoNumero.format(totalDe(p))}</b>
          </div>
        ))}
      </section>
    </aside>
  );
}
