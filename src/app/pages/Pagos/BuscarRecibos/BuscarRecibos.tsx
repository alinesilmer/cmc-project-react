import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ReceiptText } from "lucide-react";

import { useAppSnackbar } from "@/app/hooks/useAppSnackbar";
import Franja from "@/app/components/layout/Franja/Franja";
import AppSearchSelect, { type AppSearchSelectOption } from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import BotonDescarga from "@/app/components/ui/BotonDescarga/BotonDescarga";
import { fetchMedicos } from "@/app/pages/Deducciones/api";
import { comoErrorApi, detalleDeError } from "@/app/shared/lib/httpErrors";
import { CMC_LOGO_SRC, fetchAsDataUrl } from "@/app/shared/lib/documentos/institucion";
import lq from "../Liquidacion.module.scss";
import { fechaDMA, fmt, mesLabel } from "../types";
import { generarReciboPdf } from "../pdf/reciboPdf";
import { listarRecibosDeSocio, type ReciboConPago } from "./buscarRecibos.api";
import s from "./BuscarRecibos.module.scss";

type Etiqueta = { texto: string; clase: string };

const ESTADO_PAGO: Record<string, Etiqueta> = {
  A: { texto: "Abierto", clase: lq.abierto },
  C: { texto: "Cerrado", clase: lq.cerrado },
  P: { texto: "Pagado", clase: lq.aplicado },
};

const ESTADO_RECIBO: Record<string, Etiqueta> = {
  en_revision: { texto: "En revisión", clase: lq.enLiquidacion },
  liquidado: { texto: "Liquidado", clase: lq.abierto },
  emitido: { texto: "Emitido", clase: lq.aplicado },
  pagado: { texto: "Pagado", clase: lq.aplicado },
  anulado: { texto: "Anulado", clase: lq.anulado },
};

const Estado: React.FC<{ etiqueta?: Etiqueta; prefijo: string; valor: string }> = ({ etiqueta, prefijo, valor }) => (
  <span className={`${lq.estado} ${etiqueta?.clase ?? lq.cerrado}`}>
    {prefijo} {(etiqueta?.texto ?? valor).toLowerCase()}
  </span>
);

/** «-$18.000,00»; en cero va sin signo. */
const conSigno = (signo: "-" | "+", n: number) => `${n ? signo : ""}$${fmt(n)}`;

const claveDe =(r: ReciboConPago) => `${r.pago.anio}-${String(r.pago.mes).padStart(2, "0")}`;

/** Buscar recibos: se elige un socio (y si se quiere un período) y se ve cada recibo dentro de su pago. */
const BuscarRecibos: React.FC = () => {
  const notify = useAppSnackbar();
  // Socio y período viven en la dirección: al volver de «Abrir pago» la búsqueda sigue ahí.
  const [params, setParams] = useSearchParams();
  const medicoId = Number(params.get("socio")) || null;
  const periodo = params.get("periodo") ?? "";

  // `null` = todavía no se buscó nada.
  const [opciones, setOpciones] = useState<AppSearchSelectOption[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  // Sólo vale la última búsqueda: al tipear rápido las anteriores llegan tarde y se descartan.
  const ultimaBusqueda = useRef(0);

  const [carga, setCarga] = useState<{ medicoId: number; recibos: ReciboConPago[]; error: string | null } | null>(null);

  const logoRef = useRef<ReturnType<typeof fetchAsDataUrl> | null>(null);
  const obtenerLogo = () => (logoRef.current ??= fetchAsDataUrl(CMC_LOGO_SRC));

  const buscarSocio = async (q: string) => {
    const mia = ++ultimaBusqueda.current;
    setBuscando(true);
    try {
      const filas = await fetchMedicos(q);
      if (mia !== ultimaBusqueda.current) return;
      setOpciones(filas.map((m) => ({ id: m.id, label: m.nro_socio ? `${m.nro_socio} - ${m.nombre}` : m.nombre })));
    } catch (e) {
      if (mia === ultimaBusqueda.current) notify(detalleDeError(e, "No pudimos buscar socios."), "error");
    } finally {
      if (mia === ultimaBusqueda.current) setBuscando(false);
    }
  };

  useEffect(() => {
    if (medicoId == null) return;
    let vigente = true;
    listarRecibosDeSocio(medicoId)
      .then((recibos) => { if (vigente) setCarga({ medicoId, recibos, error: null }); })
      .catch((e: unknown) => {
        const error = detalleDeError(e, comoErrorApi(e).message || "No pudimos traer los recibos.");
        if (vigente) setCarga({ medicoId, recibos: [], error });
      });
    return () => { vigente = false; };
  }, [medicoId]);

  // Mientras llega la respuesta del socio nuevo no se muestran los recibos del anterior.
  const actual = carga && carga.medicoId === medicoId ? carga : null;
  const recibos = actual?.recibos ?? [];
  const periodos = [...new Set(recibos.map(claveDe))];
  const periodoElegido = periodos.includes(periodo) ? periodo : "";
  const visibles = periodoElegido ? recibos.filter((r) => claveDe(r) === periodoElegido) : recibos;
  const total = visibles.reduce((a, r) => a + Number(r.total_neto), 0);

  // Al entrar con el socio en la dirección todavía no hay opciones: se arma la suya con lo que dice su recibo.
  // Sólo hasta la primera búsqueda: sumarlo a los resultados haría que Enter lo vuelva a elegir.
  const info = recibos[0]?.detalle_json?.info_medico;
  const delElegido = info && medicoId != null ? [{ id: medicoId, label: `${info.nro_socio} - ${info.nombre}` }] : [];

  const elegirSocio = (id: number | null) => setParams(id ? { socio: String(id) } : {}, { replace: true });
  const elegirPeriodo = (p: string) =>
    setParams({ socio: String(medicoId), ...(p ? { periodo: p } : {}) }, { replace: true });

  const descargar = async (r: ReciboConPago) => {
    try {
      const logo = await obtenerLogo();
      const doc = await generarReciboPdf(
        { medico_id: r.medico_id, total_neto: r.total_neto, estado: r.estado, detalle_json: r.detalle_json ?? undefined },
        r.pago,
        logo,
      );
      doc.save(`recibo_${r.detalle_json?.info_medico?.nro_socio ?? r.medico_id}_pago_${r.pago.id}.pdf`);
    } catch (e) {
      notify(detalleDeError(e, "No pudimos armar el recibo."), "error");
    }
  };

  return (
    <div className={lq.pagina}>
      <Franja titulo="Buscar recibos" icono={ReceiptText} />

      <div className={s.filtros}>
        <div className={`${lq.campo} ${s.socio}`}>
          <span className={lq.rotulo}>Socio (nombre, Nº de socio, matrícula o DNI)</span>
          <AppSearchSelect
            options={opciones ?? delElegido}
            value={medicoId}
            loading={buscando}
            sinElegirMientrasCarga
            onQueryChange={(q) => void buscarSocio(q)}
            onChange={(id) => elegirSocio(id == null ? null : Number(id))}
          />
        </div>
        <label className={`${lq.campo} ${s.periodo}`}>
          <span className={lq.rotulo}>Período</span>
          <select
            className={lq.select}
            value={periodoElegido}
            onChange={(e) => elegirPeriodo(e.target.value)}
            disabled={periodos.length === 0}
          >
            <option value="">Todos los períodos</option>
            {periodos.map((p) => {
              const [anio, mes] = p.split("-").map(Number);
              return <option key={p} value={p}>{mesLabel(mes)} {anio}</option>;
            })}
          </select>
        </label>
        {visibles.length > 0 && (
          <p className={s.resumen}>
            {visibles.length === 1 ? "1 recibo" : `${visibles.length} recibos`} · neto total ${fmt(total)}
          </p>
        )}
      </div>

      {actual?.error && <div className={lq.error} role="alert">{actual.error}</div>}

      {medicoId == null ? (
        <div className={`${lq.tablaCaja} ${lq.vacio}`}>Elegí un socio para ver sus recibos.</div>
      ) : !actual ? (
        <div className={`${lq.tablaCaja} ${lq.cargando}`}>Cargando…</div>
      ) : !actual.error && recibos.length === 0 ? (
        <div className={`${lq.tablaCaja} ${lq.vacio}`}>Este socio todavía no tiene recibos generados.</div>
      ) : (
        <ul className={s.lista}>
          {visibles.map((r) => {
            const res = r.detalle_json?.resumen;
            return (
              <li key={r.id} className={`${lq.tablaCaja} ${s.tarjeta}`}>
                <div className={s.cabecera}>
                  <h2 className={s.titulo}>Pago Nº {r.pago.id}</h2>
                  <span>{mesLabel(r.pago.mes)} {r.pago.anio}</span>
                  <Estado etiqueta={ESTADO_PAGO[r.pago.estado]} prefijo="Pago" valor={r.pago.estado} />
                  <span className={s.tenue}>
                    {r.pago.cierre_timestamp && `Cerrado el ${fechaDMA(r.pago.cierre_timestamp)}`}
                    {r.pago.cierre_timestamp && r.pago.descripcion && " · "}
                    {r.pago.descripcion}
                  </span>
                  <Link className={s.abrir} to={`/panel/liquidation/${r.pago.id}?tab=recibos`}>Abrir pago</Link>
                </div>

                <div className={s.cuerpo}>
                  <div className={s.estadoRecibo}>
                    <Estado etiqueta={ESTADO_RECIBO[r.estado]} prefijo="Recibo" valor={r.estado} />
                    {r.desactualizado && <span className={s.aviso}>Desactualizado: hay que actualizarlo en el pago.</span>}
                  </div>

                  {res && (
                    <dl className={s.montos}>
                      <div>
                        <dt>Bruto</dt>
                        <dd className={lq.monto}>${fmt(res.bruto)}</dd>
                        <dd className={s.tenue}>Honorarios ${fmt(res.honorarios)} · Gastos ${fmt(res.gastos)}</dd>
                      </div>
                      <div>
                        <dt>Débitos</dt>
                        <dd className={`${lq.monto} ${res.debitos ? lq.menos : ""}`}>{conSigno("-", res.debitos)}</dd>
                      </div>
                      <div>
                        <dt>Créditos</dt>
                        <dd className={`${lq.monto} ${res.creditos ? lq.mas : ""}`}>{conSigno("+", res.creditos)}</dd>
                      </div>
                      {!!res.compensaciones && (
                        <div>
                          <dt>Compensaciones</dt>
                          <dd className={`${lq.monto} ${res.compensaciones < 0 ? lq.menos : lq.mas}`}>
                            {res.compensaciones < 0 ? "-" : "+"}${fmt(Math.abs(res.compensaciones))}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>Deducciones</dt>
                        <dd className={`${lq.monto} ${res.deducciones ? lq.menos : ""}`}>{conSigno("-", res.deducciones)}</dd>
                      </div>
                    </dl>
                  )}

                  <div className={s.cierre}>
                    <div>
                      <span className={s.tenue}>Neto a cobrar</span>
                      <strong className={`${s.neto} ${lq.monto}`}>${fmt(r.total_neto)}</strong>
                    </div>
                    <BotonDescarga formato="pdf" onClick={() => descargar(r)} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default BuscarRecibos;
