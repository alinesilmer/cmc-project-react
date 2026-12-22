// Los recibos de un socio, cada uno con el pago al que pertenece.

import { getJSON } from "@/app/shared/lib/http";
import type { DetalleJson } from "../pdf/reciboPdf";

export type ReciboConPago = {
  id: number;
  medico_id: number;
  total_neto: string | number;
  estado: string;
  detalle_json: DetalleJson | null;
  /** Borrador de un pago abierto que ya no coincide con el pago de hoy. */
  desactualizado: boolean;
  pago: {
    id: number;
    anio: number;
    mes: number;
    descripcion: string | null;
    estado: string;
    cierre_timestamp: string | null;
  };
};

export const listarRecibosDeSocio = (medicoId: number) =>
  getJSON<ReciboConPago[]>("/api/recibos/", { medico_id: medicoId });
