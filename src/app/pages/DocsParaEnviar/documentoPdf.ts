import { CMC_LOGO_SRC, fetchAsDataUrl } from "@/app/shared/lib/documentos/institucion";
import {
  AZUL,
  HEADER_H,
  MARGEN,
  TW_VERTICAL,
  loadPdfLibs,
  margenTabla,
  pintarFranja,
  pintarPies,
  tableStyles,
} from "@/app/shared/lib/documentos/pdfColegio";
import { fmtFechaVisible } from "@/app/shared/lib/fechas";

import type { DocumentoListado } from "./docs.types";
import { CLAUSULA, CLAUSULA_TITULO, COLUMNAS, CONSULTAS, TITULO_DOCUMENTO } from "./textos";

/** A4 vertical: la cláusula arriba de todo y la tabla debajo. */
export async function armarPdf({ obraSocial, medicos }: DocumentoListado): Promise<Blob> {
  const [{ JsPDF, autoTable }, logo] = await Promise.all([loadPdfLibs(), fetchAsDataUrl(CMC_LOGO_SRC)]);
  const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const detalle = `${fmtFechaVisible(new Date())}  ·  ${medicos.length} médicos`;

  let y = HEADER_H + 8;
  doc.setTextColor(...AZUL);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(CLAUSULA_TITULO, MARGEN, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const renglones: string[] = doc.splitTextToSize(CLAUSULA, TW_VERTICAL);
  y += 5;
  doc.text(renglones, MARGEN, y);
  y += renglones.length * 4 + 3;

  doc.setFont("helvetica", "bold");
  doc.text(CONSULTAS, MARGEN, y);

  autoTable(doc, {
    ...tableStyles(COLUMNAS.length),
    head: [COLUMNAS],
    body: medicos.map((m) => [m.nombre, m.direccion, m.telefono]),
    startY: y + 6,
    margin: margenTabla,
    columnStyles: { 0: { cellWidth: 62 }, 2: { cellWidth: 42 } },
    didDrawPage: () => pintarFranja(doc, logo, obraSocial, TITULO_DOCUMENTO, detalle),
  });

  pintarPies(doc, 1, false);
  return doc.output("blob");
}
