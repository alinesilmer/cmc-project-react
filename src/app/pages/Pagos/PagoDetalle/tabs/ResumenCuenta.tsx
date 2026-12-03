import React, { useId, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import Button from "@/app/components/ui/Button/Button";
import { fmt } from "../../types";
import type { ResumenArmado, VistaPrevia } from "../../pdf/resumenPagoPdf";
import s from "./ResumenCuenta.module.scss";

type Signo = "+" | "−" | "±" | "=";

const conSigno = (n: number) => `${n < 0 ? "−" : n > 0 ? "+" : ""}$${fmt(Math.abs(n))}`;
const tono = (n: number) => (n < 0 ? s.menos : n > 0 ? s.mas : undefined);

/** Un renglón de la cuenta desplegada: signo, rótulo (con su aclaración) e importe. */
const Renglon: React.FC<{
  signo?: Signo;
  rotulo: string;
  nota?: string;
  valor: number;
  /** El color del importe y del signo: lo que suma en verde, lo que resta en rojo. Con 0 queda neutro. */
  efecto?: "suma" | "resta";
  fuerte?: "subtotal" | "bruto" | "total";
}> = ({ signo, rotulo, nota, valor, efecto, fuerte }) => {
  const color = valor === 0 ? undefined : efecto === "suma" ? s.mas : efecto === "resta" ? s.menos : undefined;
  return (
    <div className={`${s.renglon} ${fuerte ? s[fuerte] : ""}`}>
      <span className={`${s.signo} ${color ?? ""}`} aria-hidden="true">{signo}</span>
      <span>
        {rotulo}
        {nota && <small className={s.nota}> · {nota}</small>}
      </span>
      <span className={`${s.importe} ${color ?? ""}`}>${fmt(valor)}</span>
    </div>
  );
};

/**
 * El resumen de montos de la vista previa: Bruto, deducciones y total a pagar a la vista y, desplegada, la cuenta
 * completa con sus subtotales. Las cifras son las de la API (las mismas del PDF y del Excel).
 */
const ResumenCuenta: React.FC<{ data: VistaPrevia; res: ResumenArmado; abiertoAlInicio?: boolean }> = ({ data, res, abiertoAlInicio = false }) => {
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const detalleId = useId();

  const r = data.resumen;
  const adelantos = Number(data.adelantos?.totales.total_bruto ?? 0);
  const facturado = r ? Number(r.total_bruto) : Number(data.liquidaciones.totales.total_bruto) + adelantos;
  const debitos = Number(r ? r.total_debitos_os : data.liquidaciones.totales.total_debitos);
  const creditos = Number(r ? r.total_creditos : data.liquidaciones.totales.total_creditos);
  const arrastres = Number(r?.total_arrastres ?? 0);
  const alProximo = Number(r?.total_negativo_proximo_mes ?? 0);
  const conceptos = res.deducciones.length;
  // Positivo: se cobra del saldo arrastrado. Negativo: queda más deuda para el próximo pago de la que entró.
  const arrastre = res.arrastreCobrado;
  const notaArrastre = alProximo !== 0
    ? `${arrastres !== 0 ? `entraron $${fmt(arrastres)}; ` : ""}$${fmt(alProximo)} pasan al próximo pago`
    : undefined;

  return (
    <section className={s.resumen} aria-label="Resumen de montos del pago">
      <div className={s.cifras}>
        <div className={s.cifra}>
          <span>Bruto</span>
          <b>${fmt(res.brutosYDebitos)}</b>
          <small>Facturas + adelantos − débitos + créditos</small>
        </div>
        {/* Sólo cuando mueven plata. El saldo arrastrado no va acá: se ve en el detalle. */}
        {res.compensacionesTotal !== 0 && (
          <div className={s.cifra}>
            <span>Compensaciones</span>
            <b className={tono(res.compensacionesTotal)}>{conSigno(res.compensacionesTotal)}</b>
          </div>
        )}
        <div className={s.cifra}>
          <span>Deducciones</span>
          <b className={tono(-res.deduccionesAplicadas)}>{conSigno(-res.deduccionesAplicadas)}</b>
          {conceptos > 0 && <small>{conceptos} {conceptos === 1 ? "concepto" : "conceptos"}</small>}
        </div>
        <div className={s.cifraTotal}>
          <span>Total a pagar</span>
          <b>${fmt(res.total)}</b>
        </div>
      </div>

      <div className={s.barra}>
        <Button
          variant="ghost"
          size="md"
          rightIcon={abierto ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-controls={detalleId}
        >
          {abierto ? "Ocultar detalle" : "Desplegar detalle"}
        </Button>
      </div>

      {abierto && (
        <div className={s.detalle} id={detalleId}>
          <h4 className={s.etapa}>1 · Lo que reconocen las obras sociales</h4>
          <Renglon rotulo="Facturas" valor={facturado - adelantos} />
          <Renglon signo="+" rotulo="Adelantos" valor={adelantos} efecto="suma" />
          <Renglon rotulo="Subtotal facturado" valor={facturado} fuerte="subtotal" />
          <Renglon signo="−" rotulo="Débitos" nota="con y sin factura" valor={debitos} efecto="resta" />
          <Renglon signo="+" rotulo="Créditos" nota="con y sin factura" valor={creditos} efecto="suma" />
          <Renglon signo="=" rotulo="Bruto" valor={res.brutosYDebitos} fuerte="bruto" />

          <h4 className={s.etapa}>2 · Lo que se suma o se descuenta</h4>
          <Renglon
            signo="±"
            rotulo="Compensaciones"
            valor={res.compensacionesTotal}
            efecto={res.compensacionesTotal < 0 ? "resta" : "suma"}
          />
          <Renglon
            signo={arrastre < 0 ? "+" : "−"}
            rotulo={arrastre < 0 ? "Débitos que pasan al próximo pago" : "Saldo arrastrado cobrado"}
            nota={notaArrastre}
            valor={Math.abs(arrastre)}
            efecto={arrastre < 0 ? "suma" : "resta"}
          />
          <Renglon
            signo="−"
            rotulo="Deducciones"
            nota={conceptos > 0 ? `${conceptos} ${conceptos === 1 ? "concepto" : "conceptos"}` : undefined}
            valor={res.deduccionesAplicadas}
            efecto="resta"
          />
          <Renglon signo="=" rotulo="Total a pagar" valor={res.total} fuerte="total" />
        </div>
      )}
    </section>
  );
};

export default ResumenCuenta;
