import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Banknote, FileText } from "lucide-react";

import Franja from "@/app/components/layout/Franja/Franja";
import AppSearchSelect, { type AppSearchSelectOption } from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import BotonAccion from "@/app/components/ui/BotonAccion/BotonAccion";
import BotonVer from "@/app/components/ui/BotonVer/BotonVer";
import Caja, { Filtros } from "@/app/components/ui/Caja/Caja";
import { filtroAncho } from "@/app/components/ui/Caja/filtroAncho";
import CampoFecha from "@/app/components/ui/CampoFecha/CampoFecha";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import Paginador from "@/app/components/ui/Paginador/Paginador";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import Vacio from "@/app/components/ui/Vacio/Vacio";
import { conDescarga } from "@/app/hooks/descargas";
import { useNotify } from "@/app/hooks/useNotify";
import { MEDIOS_PAGO, rotuloMedioPago } from "@/app/pages/Deducciones/types";
import lq from "@/app/pages/Pagos/Liquidacion.module.scss";
import { buscarSocios } from "@/app/pages/Pagos/PagoDeFactura/pagoDeFactura.api";
import { useDebounce } from "@/app/pages/Reportes/useDebounce";
import { formatFecha, hoyISO } from "@/app/shared/lib/fechas";
import { formatoNumero, formatoPesos } from "@/app/shared/lib/formatos";
import { detalleDeError } from "@/app/shared/lib/httpErrors";
import { COBROS_CAJA_KEY, listarCobrosCaja } from "./cobrosCaja.api";
import { ROTULO_ESTADO, nroComprobante, socioDe, type CobroCaja } from "./cobrosCaja.types";
import { abrirComprobante } from "./comprobantePdf";
import DetalleCobro from "./DetalleCobro";
import s from "./CobrosCaja.module.scss";

const POR_PAGINA = 50;

const CLASE_ESTADO: Record<CobroCaja["estado"], string> = {
  vigente: lq.aplicado,
  anulado_en_parte: lq.enLiquidacion,
  anulado: lq.anulado,
};

const fechaValida = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
const soloNumero = (v: string | null) => (v ?? "").replace(/\D/g, "").slice(0, 9);

/** Los comprobantes de lo cobrado en caja en Deducciones: buscar, ver el detalle y reimprimir. */
export default function CobrosCajaPage() {
  const notify = useNotify();
  // Los filtros viven en la dirección: al volver o recargar la búsqueda sigue ahí.
  const [params, setParams] = useSearchParams();
  const medicoId = Number(params.get("socio")) || null;
  const desde = fechaValida(params.get("desde"));
  const hasta = fechaValida(params.get("hasta"));
  const medio = MEDIOS_PAGO.some((m) => m.valor === params.get("medio")) ? params.get("medio")! : "";
  const numero = soloNumero(params.get("numero"));
  const pagina = Math.max(1, Math.floor(Number(params.get("pagina"))) || 1);

  const [detalle, setDetalle] = useState<CobroCaja | null>(null);

  // Cualquier filtro vuelve a la primera página.
  const filtrar = (cambios: Record<string, string>) =>
    setParams((previos) => {
      const nuevos = new URLSearchParams(previos);
      nuevos.delete("pagina");
      for (const [k, v] of Object.entries(cambios)) {
        if (v) nuevos.set(k, v);
        else nuevos.delete(k);
      }
      return nuevos;
    }, { replace: true });

  // El número se escribe de a una tecla: se busca cuando deja de cambiar.
  const [numeroEscrito, setNumeroEscrito] = useState(numero);
  const numeroListo = useDebounce(numeroEscrito);
  const filtrarRef = useRef(filtrar);
  filtrarRef.current = filtrar;
  const numeroRef = useRef(numero);
  numeroRef.current = numero;
  useEffect(() => {
    if (numeroListo !== numeroRef.current) filtrarRef.current({ numero: numeroListo });
  }, [numeroListo]);

  const [socios, setSocios] = useState<AppSearchSelectOption[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  // Sólo vale la última búsqueda: al tipear rápido las anteriores llegan tarde y se descartan.
  const ultimaBusqueda = useRef(0);
  const buscarSocio = async (q: string) => {
    const mia = ++ultimaBusqueda.current;
    setBuscando(true);
    try {
      const filas = await buscarSocios(q);
      if (mia !== ultimaBusqueda.current) return;
      setSocios(filas.map((m) => ({ id: m.id, label: m.nro_socio ? `${m.nro_socio} - ${m.nombre}` : m.nombre })));
    } catch (e) {
      if (mia === ultimaBusqueda.current) notify.error(detalleDeError(e, "No se pudieron buscar socios."));
    } finally {
      if (mia === ultimaBusqueda.current) setBuscando(false);
    }
  };

  const filtros = {
    page: pagina,
    size: POR_PAGINA,
    medico_id: medicoId ?? undefined,
    fecha_desde: desde || undefined,
    fecha_hasta: hasta || undefined,
    medio_pago: medio || undefined,
    numero: Number(numero) || undefined,
  };
  const consulta = useQuery({
    queryKey: [COBROS_CAJA_KEY, "lista", filtros],
    queryFn: () => listarCobrosCaja(filtros),
    placeholderData: keepPreviousData,
  });
  const data = consulta.data;
  const cobros = data?.items ?? [];
  // Una página que ya no existe (por una dirección vieja) lleva a la última.
  const paginaVacia = data !== undefined && !consulta.isPlaceholderData && data.total > 0 && cobros.length === 0;
  const ultimaPagina = Math.max(1, Math.ceil((data?.total ?? 0) / POR_PAGINA));
  useEffect(() => {
    if (paginaVacia) filtrarRef.current({ pagina: String(ultimaPagina) });
  }, [paginaVacia, ultimaPagina]);

  const hayFiltros = Boolean(medicoId || desde || hasta || medio || numero);
  const anulado = Number(data?.monto_total ?? 0) - Number(data?.monto_vigente ?? 0);

  // Al entrar con el socio en la dirección todavía no hay opciones: se arma la suya con su comprobante.
  const delElegido = cobros.find((c) => c.medico_id === medicoId);
  const opcionesSocio = socios ?? (delElegido ? [{ id: delElegido.medico_id, label: socioDe(delElegido) }] : []);

  const abrirPdf = async (id: number) => {
    try {
      await abrirComprobante(id);
    } catch (e) {
      notify.error(detalleDeError(e, "No se pudo armar el comprobante."));
    }
  };

  return (
    <div className={lq.pagina}>
      <Franja titulo="Cobros en caja" icono={Banknote} />

      <Caja titulo="Configuración">
        <Filtros>
          <div className={`${lq.campo} ${filtroAncho}`}>
            <span className={lq.rotulo}>Socio</span>
            <AppSearchSelect
              options={opcionesSocio}
              value={medicoId}
              loading={buscando}
              sinElegirMientrasCarga
              onQueryChange={(q) => void buscarSocio(q)}
              onChange={(id) => filtrar({ socio: id == null ? "" : String(id) })}
            />
          </div>
          <div className={`${lq.campo} ${s.corto}`}>
            <span className={lq.rotulo}>Cobrado desde</span>
            <CampoFecha value={desde} max={hasta || hoyISO()} onChange={(v) => filtrar({ desde: v })} ariaLabel="Cobrado desde" />
          </div>
          <div className={`${lq.campo} ${s.corto}`}>
            <span className={lq.rotulo}>Cobrado hasta</span>
            <CampoFecha value={hasta} min={desde || undefined} max={hoyISO()} onChange={(v) => filtrar({ hasta: v })} ariaLabel="Cobrado hasta" />
          </div>
          <label className={`${lq.campo} ${s.corto}`}>
            <span className={lq.rotulo}>Medio de pago</span>
            <select className={lq.select} value={medio} onChange={(e) => filtrar({ medio: e.target.value })}>
              <option value="">Todos</option>
              {MEDIOS_PAGO.map((m) => <option key={m.valor} value={m.valor}>{m.rotulo}</option>)}
            </select>
          </label>
          <label className={`${lq.campo} ${s.corto}`}>
            <span className={lq.rotulo}>Nº de comprobante</span>
            <input
              className={lq.input}
              inputMode="numeric"
              autoComplete="off"
              value={numeroEscrito}
              onChange={(e) => setNumeroEscrito(soloNumero(e.target.value))}
            />
          </label>
        </Filtros>
      </Caja>

      {consulta.isError && (
        <div className={lq.error} role="alert">{detalleDeError(consulta.error, "No se pudieron cargar los cobros en caja.")}</div>
      )}

      {consulta.isPending ? (
        <div className={`${lq.tablaCaja} ${lq.cargando}`}>
          <Cargando size={32} tono="marca" />
          <p>Cargando cobros en caja…</p>
        </div>
      ) : data?.total === 0 ? (
        <Vacio icono={Banknote}>
          {hayFiltros ? "No hay comprobantes con esos filtros." : "Todavía no hay comprobantes: se generan al cobrar en caja desde Deducciones."}
        </Vacio>
      ) : data ? (
        <>
          <div className={`${lq.tablaCaja} ${consulta.isPlaceholderData ? s.tablaVieja : ""}`}>
            <Tabla>
              <thead>
                <tr>
                  <th>Comprobante</th>
                  <th>Fecha</th>
                  <th>Socio</th>
                  <th>Medio de pago</th>
                  <th>Cobró</th>
                  <th>Estado</th>
                  <th>Total</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {cobros.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {nroComprobante(c.numero)}
                      <span className={s.sub}>{c.cantidad === 1 ? "1 deducción" : `${c.cantidad} deducciones`}</span>
                    </td>
                    <td>{formatFecha(c.fecha_cobro)}</td>
                    <td>{socioDe(c)}</td>
                    <td>{rotuloMedioPago(c.medio_pago)}</td>
                    <td>{c.usuario_nombre ?? "—"}</td>
                    <td><span className={`${lq.estado} ${CLASE_ESTADO[c.estado]}`}>{ROTULO_ESTADO[c.estado]}</span></td>
                    <td className={lq.monto}>
                      {formatoPesos.format(Number(c.total_vigente))}
                      {c.estado !== "vigente" && <span className={s.sub}>de {formatoPesos.format(Number(c.total))}</span>}
                    </td>
                    <td>
                      <div className={lq.accionesFila}>
                        <BotonVer etiqueta={`Ver el comprobante ${nroComprobante(c.numero)}`} onClick={() => setDetalle(c)} />
                        <BotonAccion
                          icono={FileText}
                          etiqueta={`Abrir el PDF del comprobante ${nroComprobante(c.numero)}`}
                          onClick={() => void conDescarga(() => abrirPdf(c.id))}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          </div>
          <Paginador
            pagina={pagina}
            totalPaginas={ultimaPagina}
            onCambiar={(n) => filtrar({ pagina: String(n) })}
            ocupado={consulta.isFetching}
            resumen={
              <>
                {data.total === 1 ? "1 comprobante" : `${formatoNumero.format(data.total)} comprobantes`} · vigente{" "}
                {formatoPesos.format(Number(data.monto_vigente))}
                {anulado > 0 && ` · anulado ${formatoPesos.format(anulado)}`}
              </>
            }
          />
        </>
      ) : null}

      {detalle && <DetalleCobro cobro={detalle} onClose={() => setDetalle(null)} onPdf={abrirPdf} />}
    </div>
  );
}
