import { useQuery } from "@tanstack/react-query";
import { Wallet } from "lucide-react";

import BotonDescarga from "@/app/components/ui/BotonDescarga/BotonDescarga";
import Button from "@/app/components/ui/Button/Button";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import Dialogo, { DialogoAviso, DialogoDatos } from "@/app/components/ui/Dialogo/Dialogo";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import { rotuloCondicionIva, rotuloMedioPago } from "@/app/pages/Deducciones/types";
import lq from "@/app/pages/Pagos/Liquidacion.module.scss";
import { etiquetaConcepto } from "@/app/shared/lib/conceptos";
import { periodoLargo } from "@/app/shared/lib/documentos/pdfFormatoA";
import { fechaDeInstante, formatFecha } from "@/app/shared/lib/fechas";
import { formatoPesos } from "@/app/shared/lib/formatos";
import { detalleDeError } from "@/app/shared/lib/httpErrors";
import { COBROS_CAJA_KEY, obtenerCobroCaja } from "./cobrosCaja.api";
import { cuotaDe, nroComprobante, socioDe, type CobroCaja } from "./cobrosCaja.types";
import s from "./CobrosCaja.module.scss";

type Props = {
  cobro: CobroCaja;
  onClose: () => void;
  onPdf: (id: number) => Promise<void>;
};

/** Qué se cobró en un comprobante, línea por línea, con lo que después se anuló. */
export default function DetalleCobro({ cobro, onClose, onPdf }: Props) {
  const { data, error } = useQuery({
    queryKey: [COBROS_CAJA_KEY, "detalle", cobro.id],
    queryFn: () => obtenerCobroCaja(cobro.id),
  });
  // La cabecera ya la trae la fila; al llegar el detalle manda el detalle, que es más nuevo.
  const c = data ?? cobro;
  const conAnuladas = c.estado !== "vigente";

  return (
    <Dialogo
      titulo={`Comprobante ${nroComprobante(c.numero)}`}
      icono={Wallet}
      ancho="medio"
      onClose={onClose}
      acciones={
        <>
          <Button variant="ghost" onClick={onClose}>Cerrar</Button>
          <BotonDescarga formato="pdf" onClick={() => onPdf(c.id)}>Abrir PDF</BotonDescarga>
        </>
      }
    >
      <DialogoDatos
        filas={[
          { rotulo: "Socio", valor: socioDe(c) },
          { rotulo: "Fecha del cobro", valor: formatFecha(c.fecha_cobro) },
          { rotulo: "Medio de pago", valor: rotuloMedioPago(c.medio_pago) },
          { rotulo: "IVA y factura", valor: `${rotuloCondicionIva(c.condicion_iva)} · Factura ${c.tipo_factura}` },
          { rotulo: "Registrado", valor: `${fechaDeInstante(c.created_at)}${c.usuario_nombre ? ` · ${c.usuario_nombre}` : ""}` },
          { rotulo: conAnuladas ? "Total original" : "Total", valor: formatoPesos.format(Number(c.total)) },
          ...(conAnuladas ? [{ rotulo: "Total vigente", valor: formatoPesos.format(Number(c.total_vigente)) }] : []),
        ]}
      />
      {error && <DialogoAviso tono="peligro">{detalleDeError(error, "No se pudo cargar el detalle.")}</DialogoAviso>}
      {!data && !error && <Cargando aria-label="Cargando el detalle" />}
      {data && (
        <div className={s.tablaDetalle}>
          <Tabla>
            <thead>
              <tr>
                <th>Concepto</th>
                <th>Período</th>
                <th>Importe</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((i) => (
                <tr key={i.id}>
                  <td>
                    {etiquetaConcepto(i.concepto_nro, i.concepto_nombre)}
                    {cuotaDe(i) && <span className={s.sub}>{cuotaDe(i)}</span>}
                    {i.anulada_en && (
                      <span className={s.sub}>
                        Anulada el {fechaDeInstante(i.anulada_en)}
                        {i.anulada_por_nombre && ` por ${i.anulada_por_nombre}`}
                      </span>
                    )}
                  </td>
                  <td>{periodoLargo(i.mes, i.anio)}</td>
                  <td className={`${lq.monto} ${i.anulada_en ? s.tachado : ""}`}>
                    {formatoPesos.format(Number(i.importe))}
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </div>
      )}
    </Dialogo>
  );
}
