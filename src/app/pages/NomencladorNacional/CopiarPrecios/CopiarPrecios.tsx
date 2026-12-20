import { useMemo, useState } from "react";
import { AlertCircle, ArrowRightLeft, CheckCircle2 } from "lucide-react";

import styles from "./CopiarPrecios.module.scss";
import BloqueConflictos, { Omitidos } from "./BloqueConflictos";
import AppSearchSelect from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import Modal from "@/app/components/ui/Modal/Modal";
import Aviso from "@/app/components/ui/Aviso/Aviso";
import Segmentos from "@/app/components/ui/Segmentos/Segmentos";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import FaltaVigencia from "../components/FaltaVigencia";
import { useObrasSociales } from "../../ObrasSociales/useObrasSociales";
import { useAuth } from "@/app/auth/useAuth";
import { hasScope } from "@/app/auth/scopes";
import { useNotify } from "@/app/hooks/useNotify";
import { mensajeDeError } from "@/app/shared/lib/httpErrors";
import {
  aplicarCopia,
  previsualizarCopia,
  TITULO_PASO,
  type CopiarOSPayload,
  type CopiarOSPrevia,
  type CopiarOSResultado,
} from "./copiarPrecios.api";

const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Copiar precios de una obra social a otra: valores fijos y/o galenos, códigos y valores calculados.
 * Primero se previsualiza (no escribe), se decide qué pasa con lo que el destino ya tiene
 * (por defecto se saltea) y recién al confirmar se copia.
 */
export default function CopiarPrecios() {
  const { user } = useAuth();
  const notify = useNotify();
  const puedeHabilitarDoc = hasScope(user?.scopes, "catalogo:editar");

  const [origen, setOrigen] = useState<number | null>(null);
  const [destino, setDestino] = useState<number | null>(null);
  const [valores, setValores] = useState(true);
  const [nomencladores, setNomencladores] = useState(true);
  const [modo, setModo] = useState<"origen" | "nueva">("origen");
  const [vigencia, setVigencia] = useState("");

  // La vista previa se guarda con el pedido que la generó: se copia exactamente eso.
  const [previa, setPrevia] = useState<{ pedido: CopiarOSPayload; datos: CopiarOSPrevia } | null>(null);
  const [elegidas, setElegidas] = useState<Set<string>>(new Set());
  const [previsualizando, setPrevisualizando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [copiando, setCopiando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ destino: string; datos: CopiarOSResultado } | null>(null);
  const ocupado = previsualizando || copiando;

  const osQuery = useObrasSociales();
  const osOptions = useMemo(
    () =>
      (osQuery.data ?? []).map((o) => ({
        id: o.nro_obra_social,
        label: `${o.nro_obra_social} · ${o.nombre}`,
        codigo: o.nro_obra_social,
      })),
    [osQuery.data],
  );
  const nombreDe = (nro: number | null) => osOptions.find((o) => o.id === nro)?.label ?? "";

  /** Cambiar lo que se copia invalida la vista previa y las decisiones. */
  function cambiar<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      setPrevia(null);
      setElegidas(new Set());
      setResultado(null);
      setError(null);
    };
  }

  const puedePrevisualizar =
    origen != null && destino != null && origen !== destino && (valores || nomencladores) &&
    (modo === "origen" || !!vigencia) && !ocupado;

  async function previsualizar(pedido: CopiarOSPayload) {
    setPrevisualizando(true);
    setError(null);
    setResultado(null);
    try {
      const datos = await previsualizarCopia(pedido);
      setPrevia({ pedido, datos });
      setElegidas(new Set());
    } catch (e) {
      setPrevia(null);
      setError(mensajeDeError(e, "No se pudo previsualizar."));
    } finally {
      setPrevisualizando(false);
    }
  }

  function pedidoActual(): CopiarOSPayload {
    return {
      origen_obra_social_nro: origen as number,
      destino_obra_social_nro: destino as number,
      valores,
      nomencladores,
      vigencia_modo: modo,
      vigencia: modo === "nueva" ? vigencia : null,
      habilitar_documentacion: false,
    };
  }

  const conflictos = useMemo(() => previa?.datos.bloques.flatMap((b) => b.conflictos) ?? [], [previa]);
  const posibles = conflictos.filter((c) => !c.bloqueo);
  const sugeridas = posibles.filter((c) => c.sugerido);
  const bloqueadas = conflictos.length - posibles.length;
  // Los códigos van siempre con la configuración del origen: no se muestran ni se cuentan.
  const bloques = previa?.datos.bloques.filter((b) => b.paso !== "codigos") ?? [];
  const nuevos = bloques.reduce((n, b) => n + b.nuevos, 0);
  const hayCambios =
    elegidas.size > 0 || (previa?.datos.bloques.some((b) => b.nuevos + b.actualizan > 0) ?? false);
  const salteados = conflictos.length - elegidas.size;
  const politica =
    elegidas.size === 0 ? "saltear" : sugeridas.every((c) => elegidas.has(c.clave)) ? "sobrescribir" : "mixta";

  function elegir(claves: string[], sobrescribir: boolean) {
    setElegidas((prev) => {
      const next = new Set(prev);
      claves.forEach((c) => (sobrescribir ? next.add(c) : next.delete(c)));
      return next;
    });
  }

  async function copiar() {
    if (!previa) return;
    setCopiando(true);
    setError(null);
    try {
      const datos = await aplicarCopia({ ...previa.pedido, sobrescribir: [...elegidas] });
      setResultado({ destino: nombreDe(previa.pedido.destino_obra_social_nro), datos });
      setPrevia(null);
      setElegidas(new Set());
      if (datos.pasos.some((p) => p.estado === "error")) {
        notify.warning("La copia terminó con un paso que falló", "Revisá el resumen.", { duration: 8000 });
      } else notify.success("Copia terminada");
    } catch (e) {
      const mensaje = mensajeDeError(e, "No se pudo copiar. No se guardó nada.");
      setError(mensaje);
      notify.error("No se pudo copiar", mensaje, { duration: 8000 });
    } finally {
      setCopiando(false);
      setConfirmando(false);
    }
  }

  const doc = previa?.datos.documentacion;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <span className={styles.headerIcon}><ArrowRightLeft size={22} /></span>
        <div>
          <h1 className={styles.title}>Copiar precios entre obras sociales</h1>
          <p className={styles.subtitle}>
            Copia lo vigente de una obra social a otra. Primero revisás qué pasa en el destino; recién al confirmar se
            guarda. Los códigos toman la configuración del origen; los precios que solo tiene el destino no se tocan.
          </p>
        </div>
      </header>

      <section className={styles.panel} aria-label="Qué copiar">
        <div className={styles.fila}>
          <div className={styles.campo}>
            <span className={styles.label}>Obra social de origen</span>
            <AppSearchSelect
              options={osOptions}
              value={origen}
              ordenar
              loading={osQuery.isLoading}
              disabled={osQuery.isLoading || ocupado}
              onChange={(v) => cambiar(setOrigen)(v == null ? null : Number(v))}
            />
          </div>
          <div className={styles.campo}>
            <span className={styles.label}>Obra social de destino</span>
            <AppSearchSelect
              options={osOptions.filter((o) => o.id !== origen)}
              value={destino}
              ordenar
              loading={osQuery.isLoading}
              disabled={osQuery.isLoading || ocupado}
              onChange={(v) => cambiar(setDestino)(v == null ? null : Number(v))}
            />
          </div>
        </div>
        {origen != null && origen === destino && (
          <p className={styles.error} role="alert"><AlertCircle size={15} /> El origen y el destino no pueden ser la misma.</p>
        )}

        <fieldset className={styles.grupo}>
          <legend className={styles.label}>Qué copiar</legend>
          <label className={styles.opcion}>
            <input type="checkbox" checked={valores} disabled={ocupado} onChange={(e) => cambiar(setValores)(e.target.checked)} />
            <b>Valores fijos</b>
          </label>
          <label className={styles.opcion}>
            <input type="checkbox" checked={nomencladores} disabled={ocupado} onChange={(e) => cambiar(setNomencladores)(e.target.checked)} />
            <b>Galenos / nomencladores</b>
          </label>
        </fieldset>

        <div className={styles.vigencia}>
          <span className={styles.label}>Vigencia</span>
          <Segmentos
            ariaLabel="Vigencia"
            valor={modo}
            onChange={(v) => !ocupado && v !== modo && cambiar(setModo)(v)}
            opciones={[
              { valor: "origen", rotulo: "Mantener la del origen" },
              { valor: "nueva", rotulo: "Usar una nueva" },
            ]}
          />
          {modo === "nueva" && (
            <div className={styles.campo}>
              <input
                type="date"
                className={styles.input}
                aria-label="Vigencia nueva desde"
                value={vigencia}
                disabled={ocupado}
                onChange={(e) => cambiar(setVigencia)(e.target.value)}
              />
              <FaltaVigencia vigencia={vigencia} />
            </div>
          )}
          <span className={styles.grow} />
          <BotonPlano type="button" className={styles.btnPrimary} disabled={!puedePrevisualizar} onClick={() => previsualizar(pedidoActual())}>
            {previsualizando && <Cargando size={15} />}
            Previsualizar
          </BotonPlano>
        </div>
        {error && <p className={styles.error} role="alert"><AlertCircle size={15} /> {error}</p>}
      </section>

      {resultado && (
        <section className={styles.panel} role="status">
          <h2 className={styles.okTitle}><CheckCircle2 size={18} /> Resultado de la copia en {resultado.destino}</h2>
          {resultado.datos.avisos.map((a) => <Aviso key={a} tono="info">{a}</Aviso>)}
          {resultado.datos.pasos.filter((p) => p.paso !== "codigos" || p.estado === "error").map((p) => (
            <div key={p.paso} className={p.estado === "error" ? styles.pasoError : styles.paso}>
              <b>{TITULO_PASO[p.paso]}:</b>{" "}
              {p.estado === "error"
                ? `falló y no se guardó nada de este paso. ${p.error ?? ""}`
                : `${p.creados} creados · ${p.actualizados} sobrescritos · ${p.salteados} salteados · ${p.iguales} ya estaban iguales`}
              <Omitidos omitidos={p.omitidos} />
            </div>
          ))}
        </section>
      )}

      {previa && (
        <>
          {previa.datos.avisos.map((a) => <Aviso key={a}>{a}</Aviso>)}

          {doc && !doc.destino_habilitada && doc.codigos_origen > 0 && (
            <label className={`${styles.panel} ${styles.opcion}`}>
              <input
                type="checkbox"
                checked={previa.pedido.habilitar_documentacion}
                disabled={ocupado || !puedeHabilitarDoc}
                onChange={(e) => previsualizar({ ...previa.pedido, habilitar_documentacion: e.target.checked })}
              />
              <span>
                <b>Habilitar la documentación digital en el destino</b>
                <small>
                  {puedeHabilitarDoc
                    ? "Se habilita en la obra social al copiar y los códigos quedan pidiéndola igual que en el origen."
                    : "Necesitás permiso para editar obras sociales; sin habilitarla, esa configuración no se copia."}
                </small>
              </span>
            </label>
          )}

          {conflictos.length > 0 && (
            <section className={styles.panel} aria-label="Qué hacer con lo que ya existe">
              <div className={styles.politica}>
                <span className={styles.label}>Lo que el destino ya tiene distinto ({conflictos.length})</span>
                <Segmentos
                  ariaLabel="Qué hacer con lo que ya existe"
                  valor={politica}
                  onChange={(v) => setElegidas(new Set(v === "sobrescribir" ? sugeridas.map((c) => c.clave) : []))}
                  opciones={[
                    { valor: "saltear", rotulo: "Saltear" },
                    { valor: "sobrescribir", rotulo: "Sobrescribir" },
                  ]}
                />
              </div>
              <p className={styles.ayuda}>
                Sobrescribir cierra la vigencia del destino y abre la nueva: el historial se conserva. Podés desmarcar
                filas puntuales en cada tabla.
                {posibles.length > sugeridas.length &&
                  ` ${posibles.length - sugeridas.length} no se marcan solos porque el origen está en $0.`}
              </p>
              {bloqueadas > 0 && (
                <Aviso tono="info">
                  {bloqueadas} no se pueden sobrescribir (el motivo está en cada fila). Si es por la fecha, probá con
                  «Usar una nueva» vigencia.
                </Aviso>
              )}
            </section>
          )}

          {bloques.map((b) => (
            <BloqueConflictos
              key={`${b.paso}-${previa.pedido.habilitar_documentacion}`}
              bloque={b}
              elegidas={elegidas}
              onElegir={elegir}
              disabled={ocupado}
            />
          ))}

          <div className={styles.pie}>
            <span className={styles.grow}>
              <b>{nuevos}</b> se crean · <b>{elegidas.size}</b> se sobrescriben · <b>{salteados}</b> se saltean
            </span>
            <BotonPlano
              type="button"
              className={styles.btnPrimary}
              disabled={ocupado || !hayCambios}
              onClick={() => setConfirmando(true)}
            >
              Copiar
            </BotonPlano>
          </div>
        </>
      )}

      <Modal isOpen={confirmando} onClose={() => !copiando && setConfirmando(false)} title="Confirmar la copia" size="small">
        {previa && (
          <>
            <p className={styles.ayuda}>
              De <b>{nombreDe(previa.pedido.origen_obra_social_nro)}</b> a{" "}
              <b>{nombreDe(previa.pedido.destino_obra_social_nro)}</b>,{" "}
              {previa.pedido.vigencia ? `con vigencia desde ${fechaCorta(previa.pedido.vigencia)}` : "con la vigencia del origen"}.
            </p>
            <ul className={styles.confirmList}>
              <li><span>Se crean</span><b>{nuevos}</b></li>
              <li><span>Se sobrescriben en el destino</span><b>{elegidas.size}</b></li>
              <li><span>Se saltean (quedan como están)</span><b>{salteados}</b></li>
              {previa.pedido.habilitar_documentacion && (
                <li><span>Documentación digital en el destino</span><b>se habilita</b></li>
              )}
            </ul>
            {copiando && (
              <p className={styles.ayuda} role="status">Copiando. Puede tardar un par de minutos: no cierres esta pantalla.</p>
            )}
            <div className={styles.modalAcciones}>
              <BotonPlano type="button" className={styles.btnSecondary} disabled={copiando} onClick={() => setConfirmando(false)}>
                Volver
              </BotonPlano>
              <BotonPlano type="button" className={styles.btnPrimary} disabled={copiando} onClick={copiar}>
                {copiando && <Cargando size={15} />}
                Copiar
              </BotonPlano>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
