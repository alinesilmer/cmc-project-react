import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FileCheck2 } from "lucide-react";

import s from "./TabDocumentacionDigital.module.scss";
import { getCodigosDelSocio, type CodigoDelSocio } from "@/app/pages/NomencladorNacional/CodigosPorOS/documentacionMedicos.api";
import { detalleError } from "@/app/pages/NomencladorNacional/utiles";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import Vacio from "@/app/components/ui/Vacio/Vacio";

const fecha = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

function situacion(c: CodigoDelSocio): string {
  if (!c.documentacion_digital) return "No se le pide: la obra social no tiene documentación digital.";
  return c.alcance === "solo" ? `Se le pide desde el ${fecha(c.desde)}` : "Exceptuado: no se le pide";
}

/** Ficha del socio → «Documentación digital»: en qué códigos está nombrado. Solo consulta. */
export default function TabDocumentacionDigital({ nroSocio }: { nroSocio: number }) {
  const consulta = useQuery({
    queryKey: ["documentacion-del-socio", nroSocio],
    queryFn: () => getCodigosDelSocio(nroSocio),
    staleTime: 0,
  });

  if (consulta.isLoading) return <p className={s.nota}>Cargando…</p>;
  if (!consulta.data) return <p className={s.alerta}>{detalleError(consulta.error, "No se pudo traer la documentación digital.")}</p>;

  return (
    <div className={s.panel}>
      <p className={s.nota}>
        Códigos donde este socio está en la lista de «Solo a» o de «Todos excepto». Los que se piden a todos los médicos no
        aparecen acá. Se cambia desde «Códigos por obra social».
      </p>
      {consulta.data.length === 0 ? (
        <Vacio icono={FileCheck2}>No está en la lista de ningún código.</Vacio>
      ) : (
        <div className={s.envoltorio}>
          <Tabla>
            <thead>
              <tr>
                <th>Obra social</th>
                <th>Código</th>
                <th>Documentación</th>
              </tr>
            </thead>
            <tbody>
              {consulta.data.map((c) => (
                <tr key={`${c.obra_social_nro}-${c.nomenclador_id}`}>
                  <td>{c.obra_social_nro} · {c.obra_social_nombre}</td>
                  <td>
                    <Link to={`/panel/nomenclador/codigos-por-os?os=${c.obra_social_nro}&codigo=${c.codigo}`}>{c.codigo}</Link>
                    {c.descripcion ? ` · ${c.descripcion}` : ""}
                  </td>
                  <td>{situacion(c)}</td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </div>
      )}
    </div>
  );
}
