import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import CampoFecha from "@/app/components/ui/CampoFecha/CampoFecha";
import SearchField from "@/app/components/ui/SearchField/SearchField";

import type { FiltrosActividad } from "../actividad.types";
import s from "./Filtros.module.scss";

const ATAJOS: { dias: number; rotulo: string }[] = [
  { dias: 1, rotulo: "Hoy" },
  { dias: 7, rotulo: "7 días" },
  { dias: 30, rotulo: "30 días" },
  { dias: 90, rotulo: "90 días" },
];

const TIPOS: { tipo: FiltrosActividad["tipo"]; rotulo: string }[] = [
  { tipo: "todos", rotulo: "Todo" },
  { tipo: "carga", rotulo: "Cargas" },
  { tipo: "cierre", rotulo: "Facturas" },
];

type Props = {
  filtros: FiltrosActividad;
  /** El tipo sólo filtra los movimientos: en la lista de personas no tiene efecto. */
  conTipo?: boolean;
  onChange: (cambio: Partial<FiltrosActividad>) => void;
};

/** Persona y período: lo mismo para las dos solapas. */
export default function Filtros({ filtros, conTipo = false, onChange }: Props) {
  return (
    <div className={s.filtros}>
      <SearchField
        placeholder="Buscar persona…"
        value={filtros.q}
        onChange={(e) => onChange({ q: e.target.value })}
        onClear={() => onChange({ q: "" })}
      />
      <div className={s.pastillas}>
        {ATAJOS.map(({ dias, rotulo }) => (
          <BotonPlano
            key={dias}
            type="button"
            className={`${s.pastilla} ${filtros.dias === dias ? s.activa : ""}`}
            aria-pressed={filtros.dias === dias}
            onClick={() => onChange({ dias, desde: "", hasta: "" })}
          >
            {rotulo}
          </BotonPlano>
        ))}
      </div>
      {conTipo && (
        <div className={s.pastillas}>
          {TIPOS.map(({ tipo, rotulo }) => (
            <BotonPlano
              key={tipo}
              type="button"
              className={`${s.pastilla} ${filtros.tipo === tipo ? s.activa : ""}`}
              aria-pressed={filtros.tipo === tipo}
              onClick={() => onChange({ tipo })}
            >
              {rotulo}
            </BotonPlano>
          ))}
        </div>
      )}
      <div className={s.fechas}>
        <CampoFecha ariaLabel="Desde" value={filtros.desde} max={filtros.hasta || undefined} onChange={(desde) => onChange({ desde, dias: null })} />
        <span aria-hidden="true">→</span>
        <CampoFecha ariaLabel="Hasta" value={filtros.hasta} min={filtros.desde || undefined} onChange={(hasta) => onChange({ hasta, dias: null })} />
      </div>
    </div>
  );
}
