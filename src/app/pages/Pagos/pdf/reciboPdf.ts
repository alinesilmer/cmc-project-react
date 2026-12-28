// PDF del recibo de liquidación de un médico (Formato A). El contenido sale del `detalle_json` que guardó la API.
import type { jsPDF } from "jspdf";
import { PdfFormatoA, conSigno, importe, type Fila } from "@/app/shared/lib/documentos/pdfFormatoA";
import { compararPorNroConcepto, nombreConcepto } from "@/app/shared/lib/conceptos";
import { fechaDMA, mesLabel } from "../types";

// ── Lo que trae el detalle del recibo ──

export type InfoMedico = { id: number; nro_socio: number; matricula: number; nombre: string };

export type AjusteItem = {
  ajuste_id?: number;
  lote_id: number;
  honorarios: number;
  gastos: number;
  total: number;
  observacion?: string | null;
  /** % de pago del ítem (los importes ya vienen multiplicados por él). Recibos anteriores no lo traen. */
  porcentaje_pago?: number | null;
};

/** Texto chico bajo cada débito/crédito: la observación y, si el ítem se pagó a menos (o más) del 100 %, el porcentaje. */
const subAjuste = (aj: AjusteItem): string | undefined => {
  const pct = aj.porcentaje_pago != null && aj.porcentaje_pago !== 100
    ? `al ${aj.porcentaje_pago.toLocaleString("es-AR", { maximumFractionDigits: 2 })} %`
    : null;
  return [aj.observacion || null, pct].filter(Boolean).join(" · ") || undefined;
};

/** Prestación de honorarios individuales o de sanatorio: el recibo la lista debajo de su obra social. */
export type PrestacionRecibo = { paciente: string | null; codigo: string | null; fecha: string | null; importe: number };

export type LiquidacionDetalle = {
  obra_social: string;
  periodo: string;
  total_honorarios: number;
  total_gastos: number;
  total_bruto: number;
  debitos: { total: number; detalle: AjusteItem[] };
  creditos: { total: number; detalle: AjusteItem[] };
  hi_sanatorio?: PrestacionRecibo[]; // recibos anteriores no lo traen
};

export type DeduccionItem = {
  nro_deduccion: number;
  nombre_deduccion: string;
  periodo_a_aplicar: string | null;
  /** Lo cobrado en este pago. */
  total: number;
  /** Lo que se debía de ese concepto y lo que queda después de este cobro (recibos nuevos). */
  adeudado?: number;
  saldo?: number;
  // Cuando el médico paga la deducción de otro socio (por ejemplo, la cuota de su esposa).
  por_cuenta_de?: { nro_socio: number | null; nombre: string | null };
};

export type AdelantoRecibo = {
  adelanto_id: number;
  obra_social: string;
  nro_factura: string | null;
  factura_version: number | null;
  periodo: string;
  prestaciones: number;
  total_honorarios: number;
  total_gastos: number;
  total: number;
  hi_sanatorio?: PrestacionRecibo[];
};

export type CompensacionRecibo = { compensacion_id: number; leyenda: string; importe: number };

// Débito o crédito de un lote cuya factura no está en el pago (lote sin factura, por ejemplo).
export type OtroAjusteRecibo = AjusteItem & { obra_social: string; periodo: string; tipo: "debito" | "credito" };

export type Detalle = {
  liquidaciones: Record<string, LiquidacionDetalle>;
  adelantos?: { total: number; detalle: AdelantoRecibo[] };
  compensaciones?: { total: number; detalle: CompensacionRecibo[] };
  // Deuda de liquidaciones anteriores: se resta del reconocido como un débito (ya está en «débitos»).
  arrastres?: { total: number; detalle: { deduccion_id: number; periodo: string; total: number }[] };
  deducciones: { total: number; detalle: DeduccionItem[] };
  otros_ajustes?: { total_debitos: number; total_creditos: number; detalle: OtroAjusteRecibo[] };
};

// Totales que calculó la API al generar el recibo: son los que valen.
export type ResumenRecibo = {
  honorarios: number;
  gastos: number;
  bruto: number;
  debitos: number;
  arrastres?: number; // saldo arrastrado: ya está sumado en `debitos`
  creditos: number;
  compensaciones?: number;
  reconocido: number;
  deducciones: number;
  neto_a_pagar: number;
};

export type DetalleJson = { info_medico?: InfoMedico; resumen?: ResumenRecibo; detalle?: Detalle };

export type ReciboParaPdf = {
  medico_id: number;
  total_neto: string | number;
  /** Estado del recibo: mientras no esté emitido (o pagado) el PDF lo avisa. */
  estado?: string;
  detalle_json?: DetalleJson;
};

const ACLARACION = [
  "SOLICITAMOS LA EMISION DE FACTURA Y/O RECIBO TIPO 'A','B' Y/O 'C', SEGUN CUAL SEA SU CONDICION TRIBUTARIA, POR LOS HONORARIOS PERCIBIDOS Y ENTREGARLA EN EL SECTOR DE LIQUIDACION Y PAGOS DEL COLEGIO MEDICO DE CORRIENTES.-",
  "( OBLIGACION SEGUN RG NRO. 1415/03 ).-",
];

/** «11/2026» → «Noviembre 2026». */
const periodoLargo = (p: string | null | undefined) => {
  const m = /^(\d{1,2})\/(\d{4})$/.exec(p ?? "");
  return m ? `${mesLabel(Number(m[1]))} ${m[2]}` : (p ?? "—");
};

type TotalesOS = { nombre: string; periodo: string | null; h: number; g: number; b: number; d: number; c: number; prest: PrestacionRecibo[] };

/** «11/2026» → 202611, para ordenar los períodos de una misma obra social; sin período va al final. */
const claveFecha = (p: string | null) => {
  const m = /^(\d{1,2})\/(\d{4})$/.exec(p ?? "");
  return m ? Number(m[2]) * 100 + Number(m[1]) : 999999;
};

/** Las prestaciones de una obra social, por paciente y fecha; el importe va en la columna «Bruto», que ya lo suma. */
function filasDePrestaciones(t: TotalesOS): Fila[] {
  const orden = [...t.prest].sort((a, b) =>
    (a.paciente ?? "").localeCompare(b.paciente ?? "", "es") || (a.fecha ?? "").localeCompare(b.fecha ?? ""));
  return orden.map((p, i) => ({
    texto: p.paciente?.trim() || "—",
    nota: [p.codigo ? `Cód. ${p.codigo}` : null, p.fecha ? fechaDMA(p.fecha) : null].filter(Boolean).join(" · "),
    importe: importe(p.importe),
    colImporte: 4,
    de: `${t.nombre} · ${t.periodo ?? "—"}`,
    ultima: i === orden.length - 1,
  }));
}

export async function generarReciboPdf(
  recibo: ReciboParaPdf,
  pago: { id: number; mes: number; anio: number; cierre_timestamp?: string | null },
  logo: string | null,
): Promise<jsPDF> {
  const dj = recibo.detalle_json;
  const info = dj?.info_medico;
  const detalle = dj?.detalle;
  const neto = Number(recibo.total_neto);

  const pdf = await PdfFormatoA.crear();
  // La única fecha del recibo es la de pago: la del cierre del pago. Con el pago abierto todavía no hay.
  const emitido = recibo.estado === "emitido" || recibo.estado === "pagado";
  const socio = [info?.nro_socio, info?.nombre ?? `Médico #${recibo.medico_id}`, info?.matricula]
    .filter((x) => x != null && x !== "")
    .join(" - ");

  pdf.cabecera({
    titulo: "Recibo de liquidación",
    logo,
    meta: [
      { t: "Liquidación ", b: `Nº ${pago.id}` },
      ...(pago.cierre_timestamp ? [{ t: "Fecha de pago ", b: fechaDMA(pago.cierre_timestamp) }] : []),
      ...(emitido ? [] : [{ t: "Recibo sin emitir" }]),
    ],
    fila: { izquierda: socio, derecha: `Pago de ${mesLabel(pago.mes).toLowerCase()} ${pago.anio}` },
  });

  if (detalle) {
    // ── Detalle por obra social y período de sus facturas: sin números de factura ──
    const porOS = new Map<string, TotalesOS>();
    const os = (nombre: string, periodo: string | null | undefined) => {
      const k = `${nombre || "—"}|${periodo ?? ""}`;
      if (!porOS.has(k)) porOS.set(k, { nombre: nombre || "—", periodo: periodo || null, h: 0, g: 0, b: 0, d: 0, c: 0, prest: [] });
      return porOS.get(k)!;
    };
    for (const liq of Object.values(detalle.liquidaciones)) {
      const t = os(liq.obra_social, liq.periodo);
      t.h += liq.total_honorarios; t.g += liq.total_gastos; t.b += liq.total_bruto;
      t.d += liq.debitos.total; t.c += liq.creditos.total;
      t.prest.push(...(liq.hi_sanatorio ?? []));
    }
    for (const a of detalle.adelantos?.detalle ?? []) {
      const t = os(a.obra_social, a.periodo);
      t.h += a.total_honorarios; t.g += a.total_gastos; t.b += a.total;
      t.prest.push(...(a.hi_sanatorio ?? []));
    }
    for (const aj of detalle.otros_ajustes?.detalle ?? []) {
      const t = os(aj.obra_social, aj.periodo);
      if (aj.tipo === "debito") t.d += aj.total; else t.c += aj.total;
    }
    if (porOS.size > 0) {
      const filas: Fila[] = [...porOS.values()]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || claveFecha(a.periodo) - claveFecha(b.periodo))
        .flatMap((t): Fila[] => [
          [t.nombre, t.periodo ?? "—", importe(t.h), importe(t.g), importe(t.b), t.d ? conSigno(-t.d) : "", t.c ? conSigno(t.c) : ""],
          ...filasDePrestaciones(t),
        ]);
      const hayPrestaciones = [...porOS.values()].some((t) => t.prest.length > 0);
      const suma = [...porOS.values()].reduce(
        (s, t) => ({ h: s.h + t.h, g: s.g + t.g, b: s.b + t.b, d: s.d + t.d, c: s.c + t.c }),
        { h: 0, g: 0, b: 0, d: 0, c: 0 },
      );
      filas.push({
        total: true,
        celdas: [{ t: "Total", cols: 2 }, importe(suma.h), importe(suma.g), importe(suma.b), suma.d ? conSigno(-suma.d) : "", suma.c ? conSigno(suma.c) : ""],
      });
      pdf.seccion(
        "Detalle por obra social",
        hayPrestaciones ? "Honorarios individuales y sanatorio, ya incluidos en el bruto. Consultas y prácticas no se detallan." : undefined,
      );
      pdf.tabla(
        [
          { titulo: "Obra social", ancho: 31 },
          { titulo: "Período", ancho: 10 },
          { titulo: "Honorarios", der: true },
          { titulo: "Gastos", der: true },
          { titulo: "Bruto", der: true },
          { titulo: "Débitos", der: true },
          { titulo: "Créditos", der: true },
        ],
        filas,
      );
    }

    // ── Detalle débitos/créditos: sólo eso, sin número de lote ──
    const debitos: Fila[] = [];
    const creditos: Fila[] = [];
    for (const liq of Object.values(detalle.liquidaciones)) {
      for (const aj of liq.debitos.detalle) debitos.push(["Débito", { t: liq.obra_social, sub: subAjuste(aj) }, conSigno(-aj.total)]);
      for (const aj of liq.creditos.detalle) creditos.push(["Crédito", { t: liq.obra_social, sub: subAjuste(aj) }, conSigno(aj.total)]);
    }
    for (const aj of detalle.otros_ajustes?.detalle ?? []) {
      const fila: Fila = [
        aj.tipo === "debito" ? "Débito" : "Crédito",
        { t: aj.obra_social, sub: subAjuste(aj) },
        conSigno(aj.tipo === "debito" ? -aj.total : aj.total),
      ];
      (aj.tipo === "debito" ? debitos : creditos).push(fila);
    }
    // El saldo arrastrado se resta como un débito más: sin esta fila el neto no se explica.
    for (const a of detalle.arrastres?.detalle ?? []) {
      debitos.push(["Débito", { t: "Saldo arrastrado", sub: a.periodo ? `Período de origen ${periodoLargo(a.periodo)}` : undefined }, conSigno(-a.total)]);
    }
    if (debitos.length + creditos.length > 0) {
      pdf.seccion("Detalle débitos/créditos");
      pdf.tabla([{ titulo: "Tipo", ancho: 20 }, { titulo: "Detalle" }, { titulo: "Importe", ancho: 17, der: true }], [...debitos, ...creditos]);
    }

    // ── Compensaciones: tabla aparte, sólo si el socio tiene ──
    const compensaciones = detalle.compensaciones?.detalle ?? [];
    if (compensaciones.length > 0) {
      pdf.seccion("Compensaciones");
      pdf.tabla(
        [{ titulo: "Detalle" }, { titulo: "Importe", ancho: 17, der: true }],
        compensaciones.map((c) => [c.leyenda, conSigno(c.importe)]),
      );
    }

    // ── Deducciones: a todo el ancho, ordenadas por número de concepto, que no se muestra ──
    const deds = [...detalle.deducciones.detalle].sort((a, b) => compararPorNroConcepto(a.nro_deduccion, b.nro_deduccion));
    if (deds.length > 0) {
      const conDatos = deds.every((d) => d.adeudado != null && d.saldo != null);
      const filas: Fila[] = deds.map((d) => [
        {
          t: nombreConcepto(d.nro_deduccion, d.nombre_deduccion),
          sub: d.por_cuenta_de ? `Por pago del socio Nº ${d.por_cuenta_de.nro_socio ?? "—"}` : undefined,
        },
        periodoLargo(d.periodo_a_aplicar),
        d.adeudado != null ? importe(d.adeudado) : "—",
        d.total > 0 ? conSigno(-d.total) : importe(0),   // una deducción que no se alcanzó a cobrar muestra 0,00
        d.saldo != null ? importe(d.saldo) : "—",
      ]);
      filas.push({
        total: true,
        celdas: [
          { t: "Total", cols: 2 },
          conDatos ? importe(deds.reduce((s, d) => s + (d.adeudado ?? 0), 0)) : "—",
          conSigno(-deds.reduce((s, d) => s + d.total, 0)),
          conDatos ? importe(deds.reduce((s, d) => s + (d.saldo ?? 0), 0)) : "—",
        ],
      });
      pdf.seccion("Deducciones");
      pdf.tabla(
        [
          { titulo: "Concepto", ancho: 34 },
          { titulo: "Período", ancho: 16 },
          { titulo: "Imp. adeudado", ancho: 18, der: true },
          { titulo: "Cobrado", ancho: 16, der: true },
          { titulo: "Saldo", ancho: 16, der: true },
        ],
        filas,
      );
    }
  }

  pdf.destacado(`NETO A PAGAR $ ${importe(neto)}`);
  // Débitos (con el saldo arrastrado) mayores que lo que cobra: el neto queda en 0 y la diferencia no se pierde, se le
  // descuenta en el próximo pago. Antes el recibo no lo decía (H-021).
  const deuda = Math.max(-Number(dj?.resumen?.reconocido ?? 0), 0);
  if (deuda > 0) {
    pdf.nota([
      `SALDO A DESCONTAR EN EL PRÓXIMO PAGO: $ ${importe(deuda)}. Los débitos de esta liquidación superan lo que cobra en ella: ` +
        "el neto queda en $ 0,00 y la diferencia se descuenta de su próxima liquidación.",
    ]);
  }
  pdf.nota(ACLARACION);
  return pdf.cerrar(`Recibo de liquidación · socio ${info?.nro_socio ?? recibo.medico_id}`);
}
