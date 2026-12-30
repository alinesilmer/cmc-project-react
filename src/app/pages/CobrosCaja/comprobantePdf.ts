// Comprobante interno de un cobro en caja (Formato A), para entregar al socio o reimprimir. No es una factura.
import { etiquetaConcepto } from "@/app/shared/lib/conceptos";
import { rotuloCondicionIva, rotuloMedioPago } from "@/app/pages/Deducciones/types";
import { abrirVentanaPdf, mostrarPdf } from "@/app/shared/lib/abrirPdf";
import { CMC_LOGO_SRC, fetchAsDataUrl } from "@/app/shared/lib/documentos/institucion";
import { PdfFormatoA, importe, periodoLargo, type Fila } from "@/app/shared/lib/documentos/pdfFormatoA";
import { fechaDeInstante, formatFecha } from "@/app/shared/lib/fechas";
import { obtenerCobroCaja } from "./cobrosCaja.api";
import { ROTULO_ESTADO, cuotaDe, nroComprobante, socioDe, type CobroCajaDetalle } from "./cobrosCaja.types";

export async function generarComprobantePdf(c: CobroCajaDetalle, logo: string | null): Promise<Blob> {
  const pdf = await PdfFormatoA.crear();
  const nro = nroComprobante(c.numero);
  pdf.cabecera({
    titulo: "Comprobante de cobro en caja",
    subtitulo: "Comprobante interno. No reemplaza a la factura.",
    logo,
    meta: [{ t: "Comprobante ", b: nro }, { t: "Fecha del cobro ", b: formatFecha(c.fecha_cobro) }],
    // Sin anulaciones no hace falta decir nada.
    badge: c.estado === "vigente" ? undefined : ROTULO_ESTADO[c.estado],
  });
  pdf.y += 3;
  pdf.datos([
    ["Socio", socioDe(c), 2],
    ["Medio de pago", rotuloMedioPago(c.medio_pago)],
    ["Factura", c.tipo_factura],
    ["Condición de IVA", rotuloCondicionIva(c.condicion_iva), 2],
    ["Cobró", c.usuario_nombre ?? "—", 2],
  ]);

  const filas: Fila[] = c.items.map((i) => {
    const anulada = i.anulada_en
      ? `Anulada el ${fechaDeInstante(i.anulada_en)}${i.anulada_por_nombre ? ` por ${i.anulada_por_nombre}` : ""}`
      : undefined;
    return [
      { t: etiquetaConcepto(i.concepto_nro, i.concepto_nombre), sub: anulada },
      periodoLargo(i.mes, i.anio),
      cuotaDe(i) || "—",
      importe(i.importe),
    ];
  });
  pdf.seccion("Detalle");
  pdf.tabla(
    [
      { titulo: "Concepto" },
      { titulo: "Período", ancho: 20 },
      { titulo: "Cuota", ancho: 18 },
      { titulo: "Importe", ancho: 18, der: true },
    ],
    filas,
  );

  const anulado = Number(c.total) - Number(c.total_vigente);
  pdf.totales(
    anulado > 0 ? [["Total original", `$ ${importe(c.total)}`], ["Anulado", `-$ ${importe(anulado)}`]] : [],
    [anulado > 0 ? "Total vigente" : "Total", `$ ${importe(c.total_vigente)}`],
  );
  return pdf.cerrar(`Comprobante de caja ${nro}`).output("blob");
}

/** Abre el comprobante en otra pestaña. Llamarla directo en el clic: si no, el navegador bloquea la pestaña. */
export async function abrirComprobante(id: number): Promise<void> {
  const ventana = abrirVentanaPdf();
  try {
    const [cobro, logo] = await Promise.all([obtenerCobroCaja(id), fetchAsDataUrl(CMC_LOGO_SRC)]);
    await mostrarPdf(await generarComprobantePdf(cobro, logo), ventana, `comprobante_caja_${cobro.numero}.pdf`);
  } catch (e) {
    ventana?.close();
    throw e;
  }
}
