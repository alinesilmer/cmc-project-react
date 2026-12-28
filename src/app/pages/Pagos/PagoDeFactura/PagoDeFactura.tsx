import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FileSearch } from "lucide-react";

import Franja from "@/app/components/layout/Franja/Franja";
import AppSearchSelect, { type AppSearchSelectOption } from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import Aviso from "@/app/components/ui/Aviso/Aviso";
import BotonDescarga from "@/app/components/ui/BotonDescarga/BotonDescarga";
import BotonVer from "@/app/components/ui/BotonVer/BotonVer";
import Button from "@/app/components/ui/Button/Button";
import Caja, { Filtros } from "@/app/components/ui/Caja/Caja";
import { filtroAncho } from "@/app/components/ui/Caja/filtroAncho";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import SelectorMes from "@/app/components/ui/SelectorMes/SelectorMes";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import Vacio from "@/app/components/ui/Vacio/Vacio";
import { useNotify } from "@/app/hooks/useNotify";
import { useObrasSociales } from "@/app/pages/ObrasSociales/useObrasSociales";
import { CMC_LOGO_SRC, fetchAsDataUrl } from "@/app/shared/lib/documentos/institucion";
import { detalleDeError } from "@/app/shared/lib/httpErrors";
import lq from "../Liquidacion.module.scss";
import { listarRecibosDeSocio } from "../BuscarRecibos/buscarRecibos.api";
import { generarReciboPdf } from "../pdf/reciboPdf";
import { mesLabel } from "../types";
import { PAGO_DE_FACTURA_KEY, buscarSocios, obtenerPagoDeFactura, type SocioOpcion } from "./pagoDeFactura.api";
import {
  nombreVersion,
  pesos,
  plural,
  resumir,
  sumar,
  type EstadoFactura,
  type Movimiento,
  type PagoDeFactura,
} from "./pagoDeFactura.types";
import s from "./PagoDeFactura.module.scss";

const CLASE_ESTADO: Record<EstadoFactura, string> = {
  pagada: lq.aplicado,
  parcial: lq.enLiquidacion,
  abierto: lq.abierto,
  sinPago: lq.enLiquidacion,
  sinCerrar: lq.cerrado,
};

// Cerrado va en verde como pagado: cuenta como cobrado.
const ESTADO_PAGO = {
  A: { texto: "Abierto", clase: lq.abierto },
  C: { texto: "Cerrado", clase: lq.aplicado },
  P: { texto: "Pagado", clase: lq.aplicado },
};

const etiquetaSocio = (m: { nro_socio: number | null; nombre: string | null }) =>
  m.nro_socio ? `${m.nro_socio} - ${m.nombre ?? ""}` : (m.nombre ?? "");

/** En qué pago (o pagos) se pagó la factura de una obra social y un período; con socio, lo que cobró él. */
export default function PagoDeFacturaPage() {
  const notify = useNotify();
  // Los filtros viven en la dirección: al volver de un pago la consulta sigue ahí.
  const [params, setParams] = useSearchParams();
  const obraId = Number(params.get("os")) || null;
  const periodo = /^\d{4}(0[1-9]|1[0-2])$/.test(params.get("periodo") ?? "") ? params.get("periodo")! : "";
  const medicoId = Number(params.get("socio")) || null;

  const filtrar = (cambios: Record<string, string>) => {
    const nuevos = new URLSearchParams(params);
    for (const [k, v] of Object.entries(cambios)) {
      if (v) nuevos.set(k, v);
      else nuevos.delete(k);
    }
    setParams(nuevos, { replace: true });
  };

  const obras = useObrasSociales();
  const opcionesObra = useMemo(
    () => (obras.data ?? []).map((o) => ({ id: o.nro_obra_social, label: `${o.nro_obra_social} - ${o.nombre}` })),
    [obras.data],
  );

  const [socios, setSocios] = useState<SocioOpcion[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  // Sólo vale la última búsqueda: al tipear rápido las anteriores llegan tarde y se descartan.
  const ultimaBusqueda = useRef(0);
  const buscarSocio = async (q: string) => {
    const mia = ++ultimaBusqueda.current;
    setBuscando(true);
    try {
      const filas = await buscarSocios(q);
      if (mia === ultimaBusqueda.current) setSocios(filas);
    } catch (e) {
      if (mia === ultimaBusqueda.current) notify.error(detalleDeError(e, "No se pudieron buscar socios."));
    } finally {
      if (mia === ultimaBusqueda.current) setBuscando(false);
    }
  };

  const completa = obraId != null && periodo !== "";
  const consulta = useQuery({
    queryKey: [PAGO_DE_FACTURA_KEY, obraId, periodo, medicoId],
    queryFn: () => obtenerPagoDeFactura(obraId!, periodo, medicoId),
    enabled: completa,
  });
  const data = completa ? consulta.data : undefined;

  // Al entrar con el socio en la dirección todavía no hay opciones: se arma la suya con la respuesta.
  const opcionesSocio: AppSearchSelectOption[] = (socios ?? (data?.medico ? [data.medico] : [])).map((m) => ({
    id: m.id,
    label: etiquetaSocio(m),
  }));

  const obra = opcionesObra.find((o) => o.id === obraId)?.label ?? `la obra social ${obraId}`;
  const resumen = data ? resumir(data, obra) : null;

  return (
    <div className={lq.pagina}>
      <Franja titulo="Pago de una factura" icono={FileSearch} />

      <Caja titulo="Configuración">
        <Filtros>
          <label className={`${lq.campo} ${s.periodo}`}>
            <span className={lq.rotulo}>Período</span>
            <SelectorMes
              value={periodo ? new Date(Number(periodo.slice(0, 4)), Number(periodo.slice(4)) - 1, 1) : null}
              onChange={(d) => filtrar({ periodo: d ? `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}` : "" })}
            />
          </label>
          <div className={`${lq.campo} ${filtroAncho}`}>
            <span className={lq.rotulo}>Obra social</span>
            <AppSearchSelect
              options={opcionesObra}
              value={obraId}
              loading={obras.isLoading}
              onChange={(id) => filtrar({ os: id == null ? "" : String(id) })}
            />
          </div>
          <div className={`${lq.campo} ${filtroAncho}`}>
            <span className={lq.rotulo}>Socio (opcional)</span>
            <AppSearchSelect
              options={opcionesSocio}
              value={medicoId}
              loading={buscando}
              sinElegirMientrasCarga
              onQueryChange={(q) => void buscarSocio(q)}
              onChange={(id) => filtrar({ socio: id == null ? "" : String(id) })}
            />
          </div>
        </Filtros>
      </Caja>

      {obras.isError && <div className={lq.error} role="alert">No se pudieron cargar las obras sociales.</div>}
      {completa && consulta.isError && (
        <div className={lq.error} role="alert">
          {detalleDeError(consulta.error, "No se pudo consultar el pago de la factura.")}
        </div>
      )}

      {!completa ? (
        <Vacio icono={FileSearch}>Elegí un período y una obra social para ver en qué pago se pagó la factura.</Vacio>
      ) : consulta.isLoading ? (
        <div className={`${lq.tablaCaja} ${lq.cargando}`}>
          <Cargando size={32} tono="marca" />
        </div>
      ) : resumen?.tipo === "mensaje" ? (
        <div className={`${lq.tablaCaja} ${lq.vacio} ${s.vacio}`}>
          <FileSearch size={34} aria-hidden="true" />
          <p>{resumen.titulo}</p>
          {resumen.detalle && <p>{resumen.detalle}</p>}
          {resumen.verTodos && (
            <Button type="button" variant="secondary" onClick={() => filtrar({ socio: "" })}>
              Ver la factura completa
            </Button>
          )}
        </div>
      ) : resumen && data ? (
        <>
          <section className={lq.tira}>
            <div className={s.respuesta}>
              {resumen.estado && (
                <span className={`${lq.estado} ${CLASE_ESTADO[resumen.estado.clave]}`}>{resumen.estado.texto}</span>
              )}
              <h2>{resumen.titulo}</h2>
              <p>{resumen.detalle}</p>
            </div>
            {resumen.cifras.map((c) => (
              <div className={lq.tiraDato} key={c.rotulo}>
                <span>{c.rotulo}</span>
                <b>{pesos(c.valor)}</b>
              </div>
            ))}
          </section>

          {resumen.notas.length > 0 && (
            <ul className={s.notas}>
              {resumen.notas.map((n) => (
                <li key={n}>
                  <Aviso tono="info">{n}</Aviso>
                </li>
              ))}
            </ul>
          )}

          {data.movimientos.length > 0 && <Movimientos data={data} />}

          {data.medico && data.movimientos.length > 0 && (
            <Aviso tono="info">
              Son los importes de esta factura, antes de deducciones. La cuota, las retenciones y lo demás se descuentan
              del pago completo: lo que el socio recibió en total está en el recibo.
            </Aviso>
          )}
        </>
      ) : null}
    </div>
  );
}

function Movimientos({ data }: { data: PagoDeFactura }) {
  const notify = useNotify();
  const logo = useRef<ReturnType<typeof fetchAsDataUrl> | null>(null);
  const filas = data.movimientos;
  const facturaDe = (m: Movimiento) => data.facturas.find((f) => f.factura_id === m.factura_id);

  const total = {
    bruto: sumar(filas, (m) => m.bruto),
    debitos: sumar(filas, (m) => m.debitos),
    creditos: sumar(filas, (m) => m.creditos),
    neto: sumar(filas, (m) => m.neto),
  };

  const descargarRecibo = async (m: Movimiento) => {
    try {
      const recibos = await listarRecibosDeSocio(data.medico!.id);
      const r = recibos.find((x) => x.pago.id === m.pago_id);
      if (!r) {
        notify.error("No encontramos el recibo de ese pago.");
        return;
      }
      logo.current ??= fetchAsDataUrl(CMC_LOGO_SRC);
      const doc = await generarReciboPdf(
        { medico_id: r.medico_id, total_neto: r.total_neto, estado: r.estado, detalle_json: r.detalle_json ?? undefined },
        r.pago,
        await logo.current,
      );
      doc.save(`recibo_${r.detalle_json?.info_medico?.nro_socio ?? r.medico_id}_pago_${r.pago.id}.pdf`);
    } catch (e) {
      notify.error(detalleDeError(e, "No se pudo armar el recibo."));
    }
  };

  const queEs = (m: Movimiento) => {
    const prestaciones = plural(m.prestaciones, "prestación", "prestaciones");
    if (m.tipo === "adelanto") {
      return { titulo: `Adelanto #${m.adelanto_id}`, sub: `De la ${nombreVersion(m.version).toLowerCase()} · ${prestaciones}` };
    }
    if (m.tipo === "ajustes") {
      return { titulo: "Ajustes posteriores", sub: `Débitos y créditos de la ${nombreVersion(m.version).toLowerCase()}` };
    }
    const nro = facturaDe(m)?.nro_factura;
    return { titulo: nombreVersion(m.version), sub: nro ? `${nro} · ${prestaciones}` : prestaciones };
  };

  const destino = (m: Movimiento) => {
    if (m.tipo === "adelanto") return { to: `/panel/adelantos/${m.adelanto_id}`, etiqueta: "Ver adelanto" };
    if (m.tipo === "ajustes") return { to: `/panel/liquidation/${m.pago_id}?tab=lotes`, etiqueta: "Ver lotes del pago" };
    return { to: `/panel/liquidation/${m.pago_id}/facturas/${m.liquidacion_id}`, etiqueta: "Ver factura en el pago" };
  };

  return (
    <div className={lq.tablaCaja}>
      <Tabla>
        <thead>
          <tr>
            <th scope="col">Pago</th>
            <th scope="col">Estado</th>
            <th scope="col">Qué se pagó</th>
            <th scope="col" className={s.der}>% de pago</th>
            <th scope="col" className={s.der}>Bruto</th>
            <th scope="col" className={s.der}>Débitos</th>
            <th scope="col" className={s.der}>Créditos</th>
            <th scope="col" className={s.der}>Neto</th>
            <th scope="col">{data.medico ? "Ver / recibo" : "Ver"}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((m, i) => {
            const que = queEs(m);
            const estado = ESTADO_PAGO[m.pago_estado];
            const debitos = Number(m.debitos);
            const creditos = Number(m.creditos);
            // El recibo es uno por pago: va en su primera fila.
            const conRecibo = m.nro_recibo && filas.findIndex((x) => x.pago_id === m.pago_id) === i;
            return (
              <tr key={`${m.pago_id}-${m.factura_id}-${m.tipo}-${m.adelanto_id ?? ""}`}>
                <td>
                  <Link className={lq.enlace} to={`/panel/liquidation/${m.pago_id}`}>Nº {m.pago_id}</Link>
                  <span className={s.sub}>{mesLabel(m.mes)} {m.anio}</span>
                </td>
                <td><span className={`${lq.estado} ${estado.clase}`}>{estado.texto}</span></td>
                <td>
                  {que.titulo}
                  <span className={s.sub}>{que.sub}</span>
                </td>
                <td className={`${s.der} ${lq.monto}`}>
                  {m.porcentaje ? `${Number(m.porcentaje).toLocaleString("es-AR")} %` : "—"}
                </td>
                <td className={`${s.der} ${lq.monto}`}>{pesos(Number(m.bruto))}</td>
                <td className={`${s.der} ${lq.monto} ${debitos ? lq.menos : ""}`}>{pesos(debitos, "−")}</td>
                <td className={`${s.der} ${lq.monto} ${creditos ? lq.mas : ""}`}>{pesos(creditos, "+")}</td>
                <td className={`${s.der} ${lq.monto} ${lq.neto}`}><strong>{pesos(Number(m.neto))}</strong></td>
                <td>
                  <div className={s.acciones}>
                    <BotonVer {...destino(m)} />
                    {conRecibo && (
                      <BotonDescarga formato="pdf" onClick={() => descargarRecibo(m)}>Recibo</BotonDescarga>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className={s.total}>
          <tr>
            <th scope="row" colSpan={4}>Total</th>
            <td className={`${s.der} ${lq.monto}`}>{pesos(total.bruto)}</td>
            <td className={`${s.der} ${lq.monto} ${total.debitos ? lq.menos : ""}`}>{pesos(total.debitos, "−")}</td>
            <td className={`${s.der} ${lq.monto} ${total.creditos ? lq.mas : ""}`}>{pesos(total.creditos, "+")}</td>
            <td className={`${s.der} ${lq.monto} ${lq.neto}`}>{pesos(total.neto)}</td>
            <td />
          </tr>
        </tfoot>
      </Tabla>
    </div>
  );
}
