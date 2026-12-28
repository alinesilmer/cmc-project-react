import { CheckCircle2, XCircle } from "lucide-react";

import CodigoSelect from "./CodigoSelect";
import type { PrestacionFormEstado } from "./usePrestacionForm";
import { formatMoneda, parseMonto } from "../validaciones.types";
import type { CampoConfig, ObraSocialConfig } from "../validaciones.types";
import s from "./CampoPrestacion.module.scss";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";

interface Props {
  campo: CampoConfig;
  os: ObraSocialConfig;
  form: PrestacionFormEstado;
  enviando: boolean;
  /** Médico sobre el que se valida (sólo lo manda el personal del Colegio). */
  nroSocio?: number;
  /** El paso ya lleva de título el nombre del campo: no se repite arriba. */
  sinRotulo?: boolean;
}

const soloDigitos = (v: string) => v.replace(/\D/g, "");

/** Deja escribir importes a la argentina: puntos de miles y una sola coma con hasta dos decimales. */
const normalizarMoneda = (v: string) => {
  const t = v.replace(/[^\d.,]/g, "");
  const coma = t.indexOf(",");
  if (coma < 0) return t;
  return t.slice(0, coma + 1) + t.slice(coma + 1).replace(/\D/g, "").slice(0, 2);
};

/** Un campo del formulario de carga, según el tipo que declara la obra social. */
export default function CampoPrestacion({ campo, os, form, enviando, nroSocio, sinRotulo = false }: Props) {
  const { valores, errores, liveChecks, setCampo, dispararConsultaEnVivo } = form;
  const error = errores[campo.name];
  const valor = valores[campo.name] ?? "";
  const invalido = Boolean(error);
  const inputId = `campo-${campo.name}`;
  const rotulo = sinRotulo ? campo.label : undefined;

  let control: React.ReactNode;

  if (campo.tipo === "codigo") {
    // Los códigos y sus precios son de una obra social: sin saber cuál, no se busca.
    const sinObra = Boolean(os.variantes) && form.obraSocial == null;
    control = (
      <CodigoSelect
        obraSocial={form.obraSocial ?? 0}
        value={valor}
        onChange={(codigo, opcion) => {
          setCampo(campo.name, codigo);
          form.setRequiereDocumentacion(Boolean(opcion?.requiereDocumentacion));
          // Prellena el coseguro sugerido del código — solo si esta obra social pide ese campo (hoy Boreal)
          // y el médico todavía no escribió uno: lo tipeado nunca se pisa.
          if (
            opcion &&
            opcion.coseguro > 0 &&
            os.campos?.some((c) => c.name === "coseguro") &&
            !(valores.coseguro ?? "").trim()
          ) {
            setCampo("coseguro", String(opcion.coseguro).replace(".", ","));
          }
        }}
        placeholder={sinObra ? "Primero ingresá el número de afiliado" : campo.placeholder}
        invalid={invalido}
        bloqueados={os.codigosBloqueados}
        disabled={enviando || sinObra}
        nroSocio={nroSocio}
      />
    );
  } else if (campo.sufijo) {
    const sufijo = campo.sufijo;
    const errorSufijo = errores[sufijo.name];
    control = (
      <div className={s.splitRow}>
        <input
          id={inputId}
          className={`${s.input} ${invalido ? s.inputInvalid : ""}`}
          inputMode="numeric"
          autoComplete="off"
          disabled={enviando}
          maxLength={campo.maxLength}
          placeholder={campo.placeholder}
          aria-label={rotulo}
          value={valor}
          onChange={(e) => setCampo(campo.name, soloDigitos(e.target.value))}
        />
        <span className={s.splitSep} aria-hidden>
          /
        </span>
        <input
          className={`${s.input} ${s.inputShort} ${errorSufijo ? s.inputInvalid : ""}`}
          inputMode="numeric"
          autoComplete="off"
          disabled={enviando}
          aria-label={sufijo.label ?? "Dígito verificador"}
          maxLength={sufijo.maxLength}
          placeholder={sufijo.placeholder}
          value={valores[sufijo.name] ?? ""}
          onChange={(e) => setCampo(sufijo.name, soloDigitos(e.target.value))}
        />
      </div>
    );
  } else if (campo.tipo === "moneda") {
    // Cómo se leyó lo tipeado: así el médico ve al instante si "1.500" quedó en 1500 y no en 1,5.
    const leido = parseMonto(valor);
    control = (
      <>
        <div className={`${s.moneyWrap} ${invalido ? s.inputInvalid : ""}`}>
          <span className={s.moneyPrefix}>$</span>
          <input
            id={inputId}
            className={s.moneyInput}
            inputMode="decimal"
            autoComplete="off"
            disabled={enviando}
            placeholder={campo.placeholder}
            aria-label={rotulo}
            value={valor}
            onChange={(e) => setCampo(campo.name, normalizarMoneda(e.target.value))}
          />
        </div>
        {campo.name === "coseguro" && (
          <span className={s.vistaPrevia} role="status">
            {leido > 0 ? `Se descontarán ${formatMoneda(leido)}` : "Sin coseguro"}
          </span>
        )}
      </>
    );
  } else {
    const esNumero = campo.tipo === "numerico" || campo.tipo === "entero";
    control = (
      <input
        id={inputId}
        className={`${s.input} ${invalido ? s.inputInvalid : ""} ${campo.uppercase ? s.uppercase : ""}`}
        type={campo.tipo === "entero" ? "number" : "text"}
        inputMode={esNumero ? "numeric" : undefined}
        autoComplete="off"
        disabled={enviando}
        maxLength={campo.maxLength}
        min={campo.min}
        max={campo.max}
        placeholder={campo.placeholder}
        aria-label={rotulo}
        value={valor}
        onChange={(e) =>
          setCampo(campo.name, campo.tipo === "numerico" ? soloDigitos(e.target.value) : e.target.value)
        }
        // Salvavidas para "pegar y salir del campo" antes de que corra el debounce — mismo criterio que el `blur` del legacy.
        onBlur={
          campo.consultaEnVivo
            ? () => dispararConsultaEnVivo(campo, valores[campo.name] ?? "", true)
            : undefined
        }
      />
    );
  }

  const anchoCorto = campo.tipo === "entero" || (campo.maxLength ?? 99) <= 4;
  const liveCheck = campo.consultaEnVivo ? liveChecks[campo.name] : undefined;
  const variantes = campo.consultaEnVivo && liveCheck && !liveCheck.loading ? os.variantes : undefined;
  const obraDelPlan = liveCheck?.resultado?.obraSocial;
  const errorVisible = error ?? (campo.sufijo ? errores[campo.sufijo.name] : undefined);

  return (
    <div className={`${s.field} ${anchoCorto ? s.fieldCorto : ""}`}>
      {!sinRotulo && (
        <label className={s.label} htmlFor={inputId}>
          {campo.label}
          {campo.required === false && <span className={s.opcional}>opcional</span>}
        </label>
      )}
      {control}
      {errorVisible && (
        <span className={s.error} role="alert">
          {errorVisible}
        </span>
      )}
      {liveCheck && (
        <span
          className={`${s.liveCheck} ${
            liveCheck.loading
              ? s.liveCheckCargando
              : liveCheck.resultado?.ok
                ? s.liveCheckOk
                : s.liveCheckError
          }`}
          role="status"
        >
          {liveCheck.loading ? (
            <>
              <Cargando size={16} /> Consultando afiliado…
            </>
          ) : liveCheck.resultado?.ok ? (
            <>
              <CheckCircle2 size={16} /> {liveCheck.resultado.texto}
            </>
          ) : (
            <>
              <XCircle size={16} /> {liveCheck.resultado?.texto}
            </>
          )}
        </span>
      )}
      {variantes &&
        (obraDelPlan != null ? (
          <p className={s.variante} role="status">
            Se carga como <strong>{variantes.find((v) => v.codigo === obraDelPlan)?.nombre}</strong>
          </p>
        ) : (
          <div className={s.variantes} role="group" aria-label="A cuál corresponde">
            <span className={s.variante}>¿A cuál corresponde la credencial?</span>
            {variantes.map((v) => (
              <BotonPlano
                key={v.codigo}
                type="button"
                className={`${s.opcionVariante} ${form.obraSocial === v.codigo ? s.opcionElegida : ""}`}
                aria-pressed={form.obraSocial === v.codigo}
                disabled={enviando}
                onClick={() => form.elegirObraSocial(v.codigo)}
              >
                {v.nombre}
              </BotonPlano>
            ))}
          </div>
        ))}
    </div>
  );
}
