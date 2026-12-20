import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { listarLotes } from "@/app/pages/Pagos/pagos.api";
import type { LoteListItem } from "@/app/pages/Pagos/types";
import type { FacturaRead } from "../types";
import styles from "../ListaFacturas.module.scss";
import lq from "@/app/pages/Pagos/Liquidacion.module.scss";
import vp from "./VerPeriodos.module.scss";

interface Props {
  factura: FacturaRead;
  /** Trae también los lotes de la factura (refacturaciones, débitos y créditos). */
  conLotes: boolean;
}

// Los lotes cuelgan de la factura por `factura_id`; la API los lista por obra social y período.
function useLotesDeFactura(factura: FacturaRead, habilitado: boolean) {
  const anio = Number(factura.periodo.slice(0, 4));
  const mes = Number(factura.periodo.slice(4, 6));
  return useQuery({
    queryKey: ["lotes-de-factura", factura.id_prestaciones],
    enabled: habilitado && Number.isInteger(anio) && Number.isInteger(mes),
    queryFn: async () => {
      const lotes = await listarLotes({
        obra_social_id: factura.cod_obr, mes: String(mes), anio: String(anio),
      });
      return lotes.filter((l) => l.factura_id === factura.id_prestaciones);
    },
  });
}

const ESTADO_LOTE: Record<LoteListItem["estado"], string> = {
  A: "Abierto", C: "Cerrado", L: "En liquidación", AP: "Aplicado",
};

const rutaLote = (l: LoteListItem) =>
  `/panel/${l.tipo === "refacturacion" ? "refacturaciones" : "debitos-creditos"}/${l.id}`;

export default function TipoFactura({ factura, conLotes }: Props) {
  const { data: lotes } = useLotesDeFactura(factura, conLotes);
  const complemento = factura.version > 1;

  return (
    <div className={vp.tipos}>
      <span className={styles.version}>{complemento ? `Complementaria v${factura.version}` : "Original"}</span>
      {lotes?.map((l) => (
        <Link
          key={l.id}
          to={rutaLote(l)}
          className={`${lq.tipo} ${l.tipo === "refacturacion" ? lq.tipoRefacturacion : lq.tipoNormal}`}
        >
          {l.tipo === "refacturacion" ? "Refacturación" : "Débitos y créditos"} #{l.id} · {ESTADO_LOTE[l.estado] ?? l.estado}
        </Link>
      ))}
    </div>
  );
}
