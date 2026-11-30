import { getJSON } from "@/app/shared/lib/http";

import type { Movimiento } from "./actividad.types";

/** Lo máximo que el servidor devuelve de una vez. */
export const TOPE_MOVIMIENTOS = 100;

/** Los últimos movimientos del personal: cargas de prestaciones y cierres de factura. */
export const listarMovimientos = () =>
  getJSON<Movimiento[]>("/api/facturacion/registro/actividad", { limit: TOPE_MOVIMIENTOS });
