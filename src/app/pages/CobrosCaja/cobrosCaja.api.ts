import { getJSON } from "@/app/shared/lib/http";
import type { CobroCajaDetalle, CobrosCajaFiltros, CobrosCajaPagina } from "./cobrosCaja.types";

const URL_COBROS_CAJA = "/api/deducciones/cobros-caja";

export const COBROS_CAJA_KEY = "cobros-caja";

export const listarCobrosCaja = (filtros: CobrosCajaFiltros) => getJSON<CobrosCajaPagina>(URL_COBROS_CAJA, filtros);

export const obtenerCobroCaja = (id: number) => getJSON<CobroCajaDetalle>(`${URL_COBROS_CAJA}/${id}`);
