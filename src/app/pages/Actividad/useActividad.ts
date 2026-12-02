import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { listarCargaPorUsuario, listarCierresPorUsuario } from "@/app/pages/facturacion/api";
import { hoyISO } from "@/app/shared/lib/fechas";
import { detalleDeError } from "@/app/shared/lib/httpErrors";

import { listarMovimientos } from "./actividad.api";
import type { FiltrosActividad } from "./actividad.types";
import { filtrarMovimientos, unirPersonas } from "./calculos";

/** Filtros de la pantalla y los datos del día elegido. */
export function useActividad(habilitado: boolean) {
  const [filtros, setFiltros] = useState<FiltrosActividad>(() => ({ q: "", tipo: "todos", dia: hoyISO() }));
  // Sube con cada cambio de filtro: las listas con página lo usan de `key` para volver a la primera.
  const [version, setVersion] = useState(0);
  const { dia } = filtros;
  const rango = { desde: dia, hasta: dia };

  const movimientos = useQuery({
    queryKey: ["actividad", "movimientos", dia],
    queryFn: () => listarMovimientos(dia),
    enabled: habilitado,
  });
  const cargas = useQuery({
    queryKey: ["actividad", "cargas", dia],
    queryFn: () => listarCargaPorUsuario({ ...rango, limit: 200 }),
    enabled: habilitado,
  });
  const cierres = useQuery({
    queryKey: ["actividad", "cierres", dia],
    queryFn: () => listarCierresPorUsuario({ ...rango, limit: 200 }),
    enabled: habilitado,
  });

  const visibles = useMemo(
    () => filtrarMovimientos(movimientos.data ?? [], filtros.q, filtros.tipo),
    [movimientos.data, filtros.q, filtros.tipo]
  );
  // La lista de personas ignora el tipo: ese filtro es sólo de la solapa de movimientos.
  const delPersonal = useMemo(
    () => filtrarMovimientos(movimientos.data ?? [], filtros.q, "todos"),
    [movimientos.data, filtros.q]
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
    visibles,
    delPersonal,
    personas,
    cargandoMovimientos: movimientos.isLoading,
    cargandoPersonas: cargas.isLoading || cierres.isLoading,
    error: error ? detalleDeError(error, "No se pudo cargar la actividad") : null,
  };
}
