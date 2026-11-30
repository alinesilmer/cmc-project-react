import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { listarCargaPorUsuario, listarCierresPorUsuario } from "@/app/pages/facturacion/api";
import { detalleDeError } from "@/app/shared/lib/httpErrors";

import { listarMovimientos } from "./actividad.api";
import type { FiltrosActividad } from "./actividad.types";
import { filtrarMovimientos, rangoDe, unirPersonas } from "./calculos";

const INICIALES: FiltrosActividad = { q: "", tipo: "todos", dias: 30, desde: "", hasta: "" };

/** Filtros de la pantalla y los datos que salen de las rutas que ya existen en el servidor. */
export function useActividad(habilitado: boolean) {
  const [filtros, setFiltros] = useState<FiltrosActividad>(INICIALES);
  // Sube con cada cambio de filtro: las listas con página lo usan de `key` para volver a la primera.
  const [version, setVersion] = useState(0);
  const rango = useMemo(() => rangoDe(filtros), [filtros]);
  // Con una sola fecha escrita todavía no hay rango que consultar.
  const rangoListo = filtros.dias !== null || Boolean(filtros.desde && filtros.hasta);

  const movimientos = useQuery({
    queryKey: ["actividad", "movimientos"],
    queryFn: listarMovimientos,
    enabled: habilitado,
  });
  const cargas = useQuery({
    queryKey: ["actividad", "cargas", rango],
    queryFn: () => listarCargaPorUsuario({ ...rango, limit: 200 }),
    enabled: habilitado && rangoListo,
  });
  const cierres = useQuery({
    queryKey: ["actividad", "cierres", rango],
    queryFn: () => listarCierresPorUsuario({ ...rango, limit: 200 }),
    enabled: habilitado && rangoListo,
  });

  const visibles = useMemo(
    () => filtrarMovimientos(movimientos.data ?? [], rango, filtros.q, filtros.tipo),
    [movimientos.data, rango, filtros.q, filtros.tipo]
  );
  // La lista de personas ignora el tipo: ese filtro es sólo de la solapa de movimientos.
  const delPersonal = useMemo(
    () => filtrarMovimientos(movimientos.data ?? [], rango, filtros.q, "todos"),
    [movimientos.data, rango, filtros.q]
  );
  const personas = useMemo(
    () => unirPersonas(cargas.data ?? [], cierres.data ?? [], filtros.q),
    [cargas.data, cierres.data, filtros.q]
  );

  const error = movimientos.error ?? cargas.error ?? cierres.error;
  return {
    filtros,
    version,
    cambiar: (cambio: Partial<FiltrosActividad>) => {
      setFiltros((f) => ({ ...f, ...cambio }));
      setVersion((v) => v + 1);
    },
    movimientos: movimientos.data ?? [],
    visibles,
    delPersonal,
    personas,
    cargandoMovimientos: movimientos.isLoading,
    cargandoPersonas: cargas.isLoading || cierres.isLoading,
    error: error ? detalleDeError(error, "No se pudo cargar la actividad") : null,
  };
}
