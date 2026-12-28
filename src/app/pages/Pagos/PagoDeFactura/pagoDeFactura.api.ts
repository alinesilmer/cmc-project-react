// En qué pago se pagó una factura (obra social + período). Sólo lectura.

import { getJSON } from "@/app/shared/lib/http";
import type { PagoDeFactura } from "./pagoDeFactura.types";

export const PAGO_DE_FACTURA_KEY = "pago-de-factura";

export const obtenerPagoDeFactura = (obraSocialId: number, periodo: string, medicoId: number | null) =>
  getJSON<PagoDeFactura>("/api/liquidacion/pago_de_factura", {
    obra_social_id: obraSocialId,
    periodo,
    ...(medicoId ? { medico_id: medicoId } : {}),
  });

export type SocioOpcion = { id: number; nro_socio: number | null; nombre: string };

// Sin `activos`: un socio dado de baja puede haber cobrado facturas viejas.
export const buscarSocios = (q: string) =>
  getJSON<SocioOpcion[]>("/api/medicos/selector", { limit: 50, ...(q.trim() ? { q: q.trim() } : {}) });
