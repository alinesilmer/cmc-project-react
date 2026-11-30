import { useMemo, useState } from "react";

import Paginador from "@/app/components/ui/Paginador/Paginador";

import type { Movimiento } from "../actividad.types";
import { agruparPorDia, ETIQUETA, minutosDe, nombreDe, rotuloDia, VERBO } from "../calculos";
import Avatar from "./Avatar";
import s from "./Feed.module.scss";

type Props = {
  movimientos: Movimiento[];
  /** En el detalle de una persona sobra el nombre: ya se sabe de quién es. */
  conPersona?: boolean;
  porPagina?: number;
};

/** Los movimientos paginados y agrupados por día, el más reciente primero. */
export default function Feed({ movimientos, conPersona = true, porPagina = 20 }: Props) {
  const [pagina, setPagina] = useState(1);
  const ordenados = useMemo(() => movimientos.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : -1)), [movimientos]);
  const totalPaginas = Math.max(1, Math.ceil(ordenados.length / porPagina));
  // Si los filtros dejan menos páginas, se vuelve a la última que exista.
  const actual = Math.min(pagina, totalPaginas);
  const inicio = (actual - 1) * porPagina;
  const grupos = useMemo(() => agruparPorDia(ordenados.slice(inicio, inicio + porPagina)), [ordenados, inicio, porPagina]);

  return (
    <div>
      {grupos.map(({ dia, items }) => (
        <section key={dia} className={s.dia}>
          <h3>{rotuloDia(dia)}</h3>
          {items.map((m) => (
            <div key={`${m.tipo}-${m.referencia}`} className={s.evento}>
              <time>{minutosDe(m)}</time>
              {conPersona && <Avatar nombre={nombreDe(m)} />}
              <span className={`${s.chip} ${m.tipo === "carga" ? s.carga : s.cierre}`}>{ETIQUETA[m.tipo]}</span>
              <span className={s.texto}>
                {conPersona && <b>{nombreDe(m)} · </b>}
                {VERBO[m.tipo]} <small>· {m.referencia}</small>
              </span>
            </div>
          ))}
        </section>
      ))}
      <Paginador
        pagina={actual}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
        estado={`${inicio + 1}–${Math.min(inicio + porPagina, ordenados.length)} de ${ordenados.length}`}
      />
    </div>
  );
}
