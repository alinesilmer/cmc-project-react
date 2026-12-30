import { useQuery } from "@tanstack/react-query";

import { fetchCuitMedico } from "./api";
import s from "./CuitSocio.module.scss";

/**
 * El CUIT del socio elegido, de sólo lectura, para poner debajo del selector «Médico». Sin socio no muestra nada.
 * La consulta va por socio (`queryKey`): al cambiar rápido, la respuesta del anterior nunca se ve en el nuevo.
 */
export default function CuitSocio({ medicoId }: { medicoId: number | null }) {
  const { data: cuit, isError } = useQuery({
    queryKey: ["medico-cuit", medicoId],
    queryFn: () => fetchCuitMedico(medicoId as number),
    enabled: medicoId != null,
  });

  if (medicoId == null) return null;

  let contenido = <>Cargando CUIT…</>;
  if (cuit) contenido = <>CUIT <b>{cuit}</b></>;
  else if (cuit === "") contenido = <>Sin CUIT cargado</>;
  else if (isError) contenido = <span className={s.error}>No se pudo consultar el CUIT.</span>;

  return <p className={s.cuit} role="status">{contenido}</p>;
}
