import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import CampoFecha from "@/app/components/ui/CampoFecha/CampoFecha";
import SearchField from "@/app/components/ui/SearchField/SearchField";
import { hoyISO } from "@/app/shared/lib/fechas";

import type { FiltrosActividad } from "../actividad.types";
import s from "./Filtros.module.scss";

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

/** Persona y día: lo mismo para las dos solapas. */
export default function Filtros({ filtros, conTipo = false, onChange }: Props) {
  return (
    <div className={s.filtros}>
      <SearchField
        placeholder="Buscar persona…"
        value={filtros.q}
        onChange={(e) => onChange({ q: e.target.value })}
        onClear={() => onChange({ q: "" })}
      />
      {/* Un campo vaciado no cambia nada: siempre hay un día elegido. */}
      <CampoFecha ariaLabel="Día" value={filtros.dia} max={hoyISO()} onChange={(dia) => dia && onChange({ dia })} />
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
    </div>
  );
}
