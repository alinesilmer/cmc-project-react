import { CalendarRange, ChevronRight } from "lucide-react";

import { formatMoneda, nombreMes } from "../validaciones.types";
import type { Periodo } from "../validaciones.types";
import s from "./Tablas.module.scss";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import { useVeImportes } from "../useVeImportes";

interface Props {
  periodos: Periodo[];
  cargando: boolean;
  onVerDetalle: (p: Periodo) => void;
}

export default function PeriodosTable({ periodos, cargando, onVerDetalle }: Props) {
  const conImportes = useVeImportes();

  if (cargando)
    return (
      <div className={s.skeletonWrap}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={s.skeletonRow} />
        ))}
      </div>
    );

  if (periodos.length === 0)
    return (
      <div className={s.empty}>
        <CalendarRange size={30} />
        <p>Todavía no hay períodos con prestaciones cargadas.</p>
      </div>
    );

  return (
    <>
      <div className={s.tableWrap}>
        <Tabla className={s.table}>
          <thead>
            <tr>
              <th>Período</th>
              <th className={s.center}>Prestaciones</th>
              {conImportes && <th className={s.right}>Total facturado</th>}
              <th className={s.center}>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {periodos.map((p) => (
              <tr key={`${p.anio}-${p.mes}`}>
                <td className={s.periodoNombre}>
                  {nombreMes(p.mes)} {p.anio}
                </td>
                <td className={s.center}>{p.cantidad}</td>
                {conImportes && (
                  <td className={`${s.right} ${s.mono} ${s.total}`}>
                    {formatMoneda(p.total)}
                  </td>
                )}
                <td className={s.center}>
                  <BotonPlano
                    type="button"
                    className={s.pdfBtn}
                    onClick={() => onVerDetalle(p)}
                  >
                    Ver detalle <ChevronRight size={15} />
                  </BotonPlano>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </div>

      <ul className={s.cardList}>
        {periodos.map((p) => (
          <li key={`${p.anio}-${p.mes}`} className={s.card}>
            <div className={s.cardTop}>
              <strong className={s.periodoNombre}>
                {nombreMes(p.mes)} {p.anio}
              </strong>
              {conImportes && <span className={`${s.mono} ${s.total}`}>{formatMoneda(p.total)}</span>}
            </div>
            <p className={s.cardSub}>{p.cantidad} prestaciones autorizadas</p>
            <div className={s.cardActions}>
              <BotonPlano
                type="button"
                className={s.cardBtn}
                onClick={() => onVerDetalle(p)}
              >
                Ver detalle <ChevronRight size={15} />
              </BotonPlano>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
