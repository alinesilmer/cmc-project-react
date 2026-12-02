import { getJSON } from "@/app/shared/lib/http";

import type { Movimiento } from "./actividad.types";

/** Todo lo que hizo el personal en un día: cargas de prestaciones y cierres de factura. */
export const listarMovimientos = (dia: string) =>
  getJSON<Movimiento[]>("/api/facturacion/registro/actividad", { dia });
