import { useMemo, useState } from "react";
import { Users } from "lucide-react";

import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import Paginador from "@/app/components/ui/Paginador/Paginador";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import Vacio from "@/app/components/ui/Vacio/Vacio";
import { formatoNumero } from "@/app/shared/lib/formatos";

import type { Movimiento, Persona } from "../actividad.types";
import { diaDe, haceCuanto, porDia, totalDe } from "../calculos";
import Avatar from "./Avatar";
import DetallePersona from "./DetallePersona";
import s from "./PersonalColegio.module.scss";

type Props = {
  personas: Persona[];
  /** Los movimientos recientes ya filtrados: de ahí salen la tira y la última actividad. */
  movimientos: Movimiento[];
  cargando: boolean;
};

/** Cuántas personas entran en cada página. */
const POR_PAGINA = 10;

/** Solapa «Personal de Colegio»: cuánto hizo cada persona del Colegio en el período. */
export default function PersonalColegio({ personas, movimientos, cargando }: Props) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const [pagina, setPagina] = useState(1);
  const dias = useMemo(() => porDia(movimientos).map((d) => d.dia), [movimientos]);
  const porUsuario = useMemo(() => {
    const mapa = new Map<string, Movimiento[]>();
    for (const m of movimientos) {
      const lista = mapa.get(m.usuario);
      if (lista) lista.push(m);
      else mapa.set(m.usuario, [m]);
    }
    return mapa;
  }, [movimientos]);

  if (cargando) return <Cargando tono="marca" size={28} aria-label="Cargando" />;
  const totalPaginas = Math.max(1, Math.ceil(personas.length / POR_PAGINA));
  const actual = Math.min(pagina, totalPaginas);
  const inicio = (actual - 1) * POR_PAGINA;

  if (personas.length === 0) return <Vacio icono={Users}>Nadie con actividad en ese período</Vacio>;

  return (
    <div className={s.lista}>
      <div className={`${s.fila} ${s.cabecera}`}>
        <span>Persona</span>
        <span className={s.tira}>Movimientos recientes</span>
        <span>Cargas</span>
        <span>Facturas</span>
        <span>Última</span>
      </div>
      {personas.slice(inicio, inicio + POR_PAGINA).map((p) => {
        const mios = porUsuario.get(p.usuario) ?? [];
        const porDiaPropio = new Map<string, number>();
        for (const m of mios) porDiaPropio.set(diaDe(m), (porDiaPropio.get(diaDe(m)) ?? 0) + 1);
        const maximo = Math.max(1, ...porDiaPropio.values());
        const ultimo = mios.reduce<string | undefined>((u, m) => (!u || diaDe(m) > u ? diaDe(m) : u), undefined);
        const abierto = abierta === p.usuario;

        return (
          <div key={p.usuario}>
            <BotonPlano
              type="button"
              className={`${s.fila} ${s.persona} ${abierto ? s.abierta : ""}`}
              aria-expanded={abierto}
              onClick={() => setAbierta(abierto ? null : p.usuario)}
            >
              <span className={s.quien}>
                <Avatar nombre={p.nombre} grande />
                <span>
                  <b>{p.nombre}</b>
                  <small>{p.usuario}</small>
                </span>
              </span>
              <span className={`${s.tira} ${s.barras}`} aria-hidden="true">
                {dias.map((dia) => {
                  const n = porDiaPropio.get(dia) ?? 0;
                  return <i key={dia} className={n ? s.con : s.sin} style={{ height: `${Math.max(8, (n / maximo) * 100)}%` }} />;
                })}
              </span>
              <span className={s.cifra}>
                <b>{formatoNumero.format(p.cargas)}</b>
              </span>
              <span className={s.cifra}>
                <b>{formatoNumero.format(p.cierres)}</b>
              </span>
              <span className={s.ultima}>{haceCuanto(ultimo)}</span>
            </BotonPlano>
            {abierto && <DetallePersona persona={p} movimientos={mios} total={totalDe(p)} />}
          </div>
        );
      })}
      <Paginador
        pagina={actual}
        totalPaginas={totalPaginas}
        onCambiar={setPagina}
        estado={`${inicio + 1}–${Math.min(inicio + POR_PAGINA, personas.length)} de ${personas.length}`}
      />
    </div>
  );
}
