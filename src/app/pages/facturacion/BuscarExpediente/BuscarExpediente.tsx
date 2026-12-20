import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Hash } from "lucide-react";

import { usePermisos } from "@/app/auth/usePermisos";
import Franja from "@/app/components/layout/Franja/Franja";
import SearchField from "@/app/components/ui/SearchField/SearchField";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import BotonVer from "@/app/components/ui/BotonVer/BotonVer";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import { detalleDeError } from "@/app/shared/lib/httpErrors";
import { listarFacturas } from "../api";
import { formatMoney } from "../money";
import { estadoLabel } from "../utiles";
import TipoFactura from "../VerPeriodos/TipoFactura";
import styles from "../ListaFacturas.module.scss";
import vp from "../VerPeriodos/VerPeriodos.module.scss";
import lq from "@/app/pages/Pagos/Liquidacion.module.scss";

const MAX_EXPEDIENTE = 2147483647;

// Un expediente es un entero positivo: lo que no lo sea no consulta nada.
const comoExpediente = (texto: string): number | null => {
  const nro = Number(texto);
  return texto && Number.isSafeInteger(nro) && nro > 0 && nro <= MAX_EXPEDIENTE ? nro : null;
};

export default function BuscarExpediente() {
  const navigate = useNavigate();
  const { can } = usePermisos();
  const [texto, setTexto] = useState("");
  const [expediente, setExpediente] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setExpediente(comoExpediente(texto)), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { data, isFetching, error } = useQuery({
    queryKey: ["factura-por-expediente", expediente],
    enabled: expediente !== null,
    queryFn: async () => (await listarFacturas({ expediente: expediente ?? undefined, limit: 1 })).data,
  });

  const factura = data?.[0] ?? null;

  return (
    <div className={styles.container}>
      <Franja titulo="Buscar expediente" icono={Hash} />

      <div className={styles.barra}>
        <SearchField
          className={styles.buscador}
          fullWidth
          placeholder="Número de expediente…"
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/\D/g, "").slice(0, 10))}
          onClear={() => setTexto("")}
          ariaLabel="Número de expediente"
        />
      </div>

      <div className={styles.tablaCaja}>
        {expediente === null ? (
          <div className={lq.vacio}>Escribí un número de expediente.</div>
        ) : isFetching && !factura ? (
          <div className={lq.cargando}><Cargando size={22} tono="marca" aria-label="Cargando" /></div>
        ) : error ? (
          <div className={lq.vacio}>{detalleDeError(error, "No se pudo buscar el expediente.")}</div>
        ) : !factura ? (
          <div className={lq.vacio}>No existe el expediente {expediente}.</div>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <th>Nº Exp.</th>
                <th>Obra social</th>
                <th>Período</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Factura</th>
                <th>Total</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={lq.mono}>{factura.id_prestaciones}</td>
                <td>
                  <span className={styles.os}>{factura.cod_obr || "—"}</span>
                  {factura.nombre_obra_social && <span className={vp.osNombre}>{factura.nombre_obra_social}</span>}
                </td>
                <td>
                  {factura.periodo_label || factura.periodo}
                  {factura.periodo_label && <span className={styles.codigo}>{factura.periodo}</span>}
                </td>
                <td><TipoFactura factura={factura} conLotes={can("lote:leer")} /></td>
                <td>
                  <span className={`${lq.estado} ${factura.estado === "A" ? lq.abierto : lq.cerrado}`}>
                    {estadoLabel(factura.estado)}
                  </span>
                </td>
                <td>
                  {factura.nro_factura ? (
                    <span className={styles.factura}>
                      <span className={lq.mono}>{factura.nro_factura}</span>
                      {factura.tipo_factura && <span className={styles.version}>{factura.tipo_factura}</span>}
                    </span>
                  ) : (
                    <span className={lq.tenue}>Sin factura</span>
                  )}
                </td>
                <td className={lq.monto}>{formatMoney(factura.importe)}</td>
                <td>
                  <div className={lq.accionesFila}>
                    <BotonVer onClick={() => navigate(`/panel/facturacion/periodos/${factura.id_prestaciones}`)} />
                  </div>
                </td>
              </tr>
            </tbody>
          </Tabla>
        )}
      </div>
    </div>
  );
}
