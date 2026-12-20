import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useNotify } from "@/app/hooks/useNotify";
import { detalleDeError } from "@/app/shared/lib/httpErrors";
import { getSecretarias } from "./secretarias.api";

const SECRETARIAS_KEY = ["secretarias"] as const;

/** Secretarias de un médico y lo que se les puede delegar. Sin `staleTime`: es una lista de gestión. */
export function useSecretarias(medicoId: number | string, habilitado: boolean) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const key = [...SECRETARIAS_KEY, String(medicoId)];

  const consulta = useQuery({
    queryKey: key,
    queryFn: () => getSecretarias(medicoId),
    enabled: habilitado,
  });

  useEffect(() => {
    if (consulta.isError) {
      notify.error("No se pudieron cargar las secretarias", detalleDeError(consulta.error, "Probá de nuevo en un rato."));
    }
  }, [consulta.isError, consulta.error, notify]);

  return {
    datos: consulta.data,
    cargando: consulta.isLoading,
    huboError: consulta.isError,
    /** Se llama después de cada alta, cambio o baja. */
    recargar: () => queryClient.invalidateQueries({ queryKey: key }),
  };
}
