import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { fetchObrasSociales } from "@/app/pages/AfiliadosPorObraSocialPage/api";
import { detalleDeError } from "@/app/shared/lib/httpErrors";

import { listarMedicosParaEnviar, listarSociosQueFacturan } from "./docs.api";

/** La obra social elegida y los médicos que van en su listado. */
export function useDocsParaEnviar() {
  const [nro, setNro] = useState<number | null>(null);

  const obras = useQuery({
    queryKey: ["docs-enviar", "obras"],
    queryFn: ({ signal }) => fetchObrasSociales(signal),
  });
  const facturan = useQuery({
    queryKey: ["docs-enviar", "facturan"],
    queryFn: listarSociosQueFacturan,
  });
  const medicos = useQuery({
    queryKey: ["docs-enviar", "medicos", nro, facturan.dataUpdatedAt],
    queryFn: ({ signal }) => listarMedicosParaEnviar(nro!, facturan.data!, signal),
    enabled: nro !== null && facturan.data !== undefined,
  });

  const error = obras.error ?? facturan.error ?? medicos.error;
  return {
    nro,
    setNro,
    obras: obras.data ?? [],
    cargandoObras: obras.isLoading,
    obraSocial: obras.data?.find((o) => o.NRO_OBRA_SOCIAL === nro)?.NOMBRE ?? "",
    medicos: medicos.data,
    cargando: nro !== null && (facturan.isLoading || medicos.isLoading),
    error: error ? detalleDeError(error, "No se pudo armar el listado") : null,
  };
}
