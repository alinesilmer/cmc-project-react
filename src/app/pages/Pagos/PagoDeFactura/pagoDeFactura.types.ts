import { formatFecha } from "@/app/shared/lib/fechas";
import { fechaDMA, fmt, mesLabel } from "../types";

export type Factura = {
  factura_id: number;
  version: number;
  nro_factura: string | null;
  estado: string | null;
  fecha_cierre: string | null;
  prestaciones: number;
  facturado: string;
  pendiente_prestaciones: number;
  pendiente_importe: string;
  /** Liquidadas en el sistema anterior: no se sabe en qué pago. */
  sin_datos_prestaciones: number;
  pagos: number[];
};

export type Movimiento = {
  pago_id: number;
  anio: number;
  mes: number;
  pago_estado: "A" | "C" | "P";
  cierre_timestamp: string | null;
  tipo: "factura" | "adelanto" | "ajustes";
  factura_id: number;
  version: number;
  liquidacion_id: number | null;
  adelanto_id: number | null;
  porcentaje: string | null;
  prestaciones: number;
  bruto: string;
  debitos: string;
  creditos: string;
  neto: string;
  nro_recibo: string | null;
};

export type PagoDeFactura = {
  obra_social_id: number;
  periodo: string;
  medico: { id: number; nro_socio: number | null; nombre: string | null } | null;
  facturas: Factura[];
  movimientos: Movimiento[];
};

export type EstadoFactura = "pagada" | "parcial" | "abierto" | "sinPago" | "sinCerrar";

export type Resumen =
  /** No hay nada para listar: sólo un mensaje. */
  | { tipo: "mensaje"; titulo: string; detalle?: string; verTodos?: boolean }
  | {
      tipo: "resultado";
      estado: { clave: EstadoFactura; texto: string } | null;
      titulo: string;
      detalle: string;
      cifras: { rotulo: string; valor: number }[];
      notas: string[];
    };

export const nombreVersion = (version: number) => (version > 1 ? `Complementaria ${version - 1}` : "Original");

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export const pesos = (n: number, signo = "") => `${n < 0 ? "−" : n ? signo : ""}$${fmt(Math.abs(n))}`;

export const periodoLabel = (periodo: string) => `${mesLabel(Number(periodo.slice(4)))} ${periodo.slice(0, 4)}`;

export const sumar = <T,>(lista: T[], valor: (x: T) => string | number) =>
  Math.round(lista.reduce((a, x) => a + Number(valor(x)), 0) * 100) / 100;

/** Un pago cerrado cuenta como cobrado: sólo el abierto queda afuera. */
export const cobrado = (m: Movimiento) => m.pago_estado !== "A";

const nrosDePago = (pagos: number[]) => [...new Set(pagos)].sort((a, b) => a - b);
const listaDePagos = (pagos: number[]) => {
  const n = nrosDePago(pagos);
  return `${n.length > 1 ? "los pagos" : "el pago"} ${n.map((x) => `Nº ${x}`).join(", ")}`;
};

/** La respuesta de la pantalla: qué se muestra arriba de la tabla (o en lugar de ella). */
export function resumir(data: PagoDeFactura, obraSocial: string): Resumen {
  const { facturas, movimientos } = data;
  const socio = data.medico ? (data.medico.nombre ?? "El socio") : null;

  if (facturas.length === 0) {
    return {
      tipo: "mensaje",
      titulo: `No hay ninguna factura de ${obraSocial} en ${periodoLabel(data.periodo)}.`,
      detalle: "Revisá el período o la obra social.",
    };
  }

  // Con socio sólo cuentan las facturas donde tiene algo.
  const propias = socio
    ? facturas.filter((f) => f.prestaciones > 0 || movimientos.some((m) => m.factura_id === f.factura_id))
    : facturas;
  if (propias.length === 0) {
    const pagos = facturas.flatMap((f) => f.pagos);
    return {
      tipo: "mensaje",
      titulo: `${socio} no cobró nada de esta factura.`,
      detalle: `No tiene prestaciones, débitos ni créditos en ella.${pagos.length ? ` La factura sí está en ${listaDePagos(pagos)}.` : ""}`,
      verTodos: true,
    };
  }

  const pendientes = propias.filter((f) => f.pendiente_prestaciones > 0);
  const sinDatos = propias.filter((f) => f.sin_datos_prestaciones > 0);
  const cobrados = movimientos.filter(cobrado);
  const abiertos = movimientos.filter((m) => !cobrado(m));

  if (movimientos.length === 0 && sinDatos.length > 0 && pendientes.length === 0) {
    return { tipo: "mensaje", titulo: "No hay datos del pago de esta factura." };
  }

  const cual = (f: Factura) => nombreVersion(f.version);
  const notas = [
    ...pendientes.map((f) => {
      const importe = `${pesos(Number(f.pendiente_importe))} (${plural(f.pendiente_prestaciones, "prestación", "prestaciones")})`;
      if (f.estado === "A") return `${cual(f)}: la factura todavía está abierta. Lleva ${importe} sin pagar.`;
      const desde = f.fecha_cierre ? ` La factura está cerrada desde el ${formatFecha(f.fecha_cierre)}.` : "";
      return `${cual(f)}: ${importe}, todavía sin pago.${desde}`;
    }),
    ...sinDatos.map((f) => `${cual(f)}: no hay datos del pago de ${plural(f.sin_datos_prestaciones, "prestación", "prestaciones")}.`),
  ];

  const cifras = [{ rotulo: socio ? "Facturado del socio" : "Facturado", valor: sumar(propias, (f) => f.facturado) }];
  if (movimientos.length) cifras.push({ rotulo: socio ? "Cobrado" : "Pagado", valor: sumar(cobrados, (m) => m.neto) });
  if (abiertos.length) cifras.push({ rotulo: "Previsto, en pago abierto", valor: sumar(abiertos, (m) => m.neto) });

  const sinCobrar = socio ? `${socio} todavía no cobró` : "Todavía no se pagó";

  if (movimientos.length === 0) {
    const abiertas = propias.every((f) => f.estado === "A");
    return {
      tipo: "resultado",
      estado: abiertas ? { clave: "sinCerrar", texto: "Sin cerrar" } : { clave: "sinPago", texto: "Sin pago" },
      titulo: sinCobrar,
      detalle: abiertas ? "La factura todavía está abierta." : "La factura no está en ningún pago.",
      cifras,
      notas,
    };
  }

  const nros = nrosDePago(cobrados.map((m) => m.pago_id));
  let titulo = sinCobrar;
  if (nros.length && socio) {
    titulo = `${socio} cobró ${pesos(sumar(cobrados, (m) => m.neto))} en ${nros.length > 1 ? `${nros.length} pagos` : `el pago Nº ${nros[0]}`}`;
  } else if (nros.length && !abiertos.length) {
    const { mes, anio } = cobrados[0];
    titulo = nros.length > 1 ? `Se repartió en ${nros.length} pagos` : `Se pagó en el pago Nº ${nros[0]} · ${mesLabel(mes)} ${anio}`;
  } else if (nros.length) {
    titulo = "Se pagó una parte";
  }

  let detalle: string;
  if (abiertos.length) {
    const previsto = `${pesos(sumar(abiertos, (m) => m.neto))} en ${listaDePagos(abiertos.map((m) => m.pago_id))}, que sigue abierto: el importe puede cambiar.`;
    detalle = nros.length
      ? `${pesos(sumar(cobrados, (m) => m.neto))} ya pagados en ${listaDePagos(nros)}. Quedan ${previsto}`
      : `Tiene ${previsto}`;
  } else if (nros.length > 1) {
    detalle = "Todos esos pagos están cerrados.";
  } else {
    detalle = cobrados[0].cierre_timestamp ? `El pago se cerró el ${fechaDMA(cobrados[0].cierre_timestamp)}.` : "";
  }

  // Con una parte sin datos del pago no se puede decir ni «pagada» ni «en parte».
  let estado: { clave: EstadoFactura; texto: string } | null = null;
  if (!nros.length) estado = { clave: "abierto", texto: "En pago abierto" };
  else if (abiertos.length || pendientes.length) estado = { clave: "parcial", texto: socio ? "Cobrado en parte" : "Pagada en parte" };
  else if (!sinDatos.length) estado = { clave: "pagada", texto: socio ? "Cobrado" : "Pagada" };

  return { tipo: "resultado", estado, titulo, detalle, cifras, notas };
}
