import { C, E, FILETE, FONDO_BANDA, relleno } from "@/app/shared/lib/documentos/excelColegio";
import { CMC_NAME } from "@/app/shared/lib/documentos/institucion";
import { fmtFechaVisible } from "@/app/shared/lib/fechas";

import type { DocumentoListado } from "./docs.types";
import { CLAUSULA, CLAUSULA_TITULO, COLUMNAS, CONSULTAS, TITULO_DOCUMENTO } from "./textos";

const ANCHOS = [44, 58, 28];

/** Mismo contenido que el PDF: título, cláusula, contacto y la tabla de tres columnas. */
export async function armarExcel({ obraSocial, medicos }: DocumentoListado): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = CMC_NAME;
  const ws = wb.addWorksheet("Médicos", {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = ANCHOS.map((width) => ({ width }));

  // Cada texto de arriba ocupa el ancho de la tabla; Excel no ajusta solo el alto de una celda combinada.
  const franja = (valor: string, alto: number, estilo: Partial<import("exceljs").Style>) => {
    const fila = ws.addRow([valor]);
    ws.mergeCells(fila.number, 1, fila.number, COLUMNAS.length);
    fila.height = alto;
    fila.getCell(1).style = { alignment: { vertical: "middle", wrapText: true }, ...estilo };
  };

  franja(TITULO_DOCUMENTO, 36, { font: E.titulo, fill: relleno(C.azul) });
  franja(`${CMC_NAME}  ·  ${obraSocial}  ·  ${fmtFechaVisible(new Date())}  ·  ${medicos.length} médicos`, 18, {
    font: E.sub,
    fill: relleno(C.azul),
  });
  franja(`${CLAUSULA_TITULO} ${CLAUSULA}`, 78, { font: E.dato });
  franja(CONSULTAS, 18, { font: E.banda });

  const cabecera = ws.addRow(COLUMNAS);
  cabecera.height = 20;
  cabecera.eachCell((celda) => {
    celda.style = { font: E.cabecera, fill: relleno(C.azul), alignment: { vertical: "middle" } };
  });
  ws.pageSetup.printTitlesRow = `${cabecera.number}:${cabecera.number}`;

  const comun: Partial<import("exceljs").Style> = {
    font: E.dato,
    border: FILETE,
    alignment: { vertical: "middle", wrapText: true },
  };
  const conBanda = { ...comun, fill: FONDO_BANDA };
  medicos.forEach((m, i) => {
    const estilo = i % 2 ? conBanda : comun;
    ws.addRow([m.nombre, m.direccion, m.telefono]).eachCell((celda) => {
      celda.style = estilo;
    });
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
