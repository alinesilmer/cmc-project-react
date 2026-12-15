import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import s from "./SelectorDocumentacion.module.scss";
import type { ConfigDocumentacion, MedicoDeLista } from "./documentacionMedicos.api";
import type { AlcanceDocumentacion } from "../nomenclador.types";
import { fetchMedicos } from "@/app/pages/facturacion/api";
import AppSearchSelect from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import Button from "@/app/components/ui/Button/Button";
import Segmentos from "@/app/components/ui/Segmentos/Segmentos";
import c from "@/app/components/ui/Paso/Campos.module.scss";

const EXPLICACION: Record<AlcanceDocumentacion, string> = {
  todos: "Se le pide a cualquier médico que cargue el código.",
  solo: "Se le pide solo a estos médicos, en lo que se cargue desde que se los agrega.",
  excepto: "Se le pide a todos menos a estos médicos.",
};

type Props = {
  valor: ConfigDocumentacion;
  onChange: (valor: ConfigDocumentacion) => void;
};

/** A quién se le pide la documentación digital: todos, «solo a» o «todos excepto», con su lista. */
export default function SelectorDocumentacion({ valor, onChange }: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [vuelta, setVuelta] = useState(0); // al elegir, el buscador se vuelve a montar vacío
  const [pegados, setPegados] = useState<string | null>(null); // null = el cuadro está cerrado

  const consulta = useQuery({
    queryKey: ["documentacion-busqueda-medicos", busqueda],
    queryFn: () => fetchMedicos(busqueda),
    enabled: busqueda.trim().length > 0,
  });
  const yaEstan = useMemo(() => new Set(valor.medicos.map((m) => m.nro_socio)), [valor.medicos]);
  const encontrados = useMemo(
    () => (consulta.data ?? []).filter((m) => !m.es_organizacion && !yaEstan.has(Number(m.cod))),
    [consulta.data, yaEstan],
  );

  function agregar(nuevos: MedicoDeLista[]) {
    const faltan = nuevos.filter((m) => !yaEstan.has(m.nro_socio));
    onChange({ ...valor, medicos: [...valor.medicos, ...faltan] });
  }

  const numeros = [...new Set((pegados ?? "").match(/\d+/g)?.map(Number) ?? [])];

  return (
    <div className={s.selector}>
      <Segmentos<AlcanceDocumentacion>
        ariaLabel="A quién se le pide la documentación"
        valor={valor.alcance}
        onChange={(alcance) => onChange({ ...valor, alcance })}
        opciones={[
          { valor: "todos", rotulo: "Todos los médicos" },
          { valor: "solo", rotulo: "Solo a:" },
          { valor: "excepto", rotulo: "Todos excepto:" },
        ]}
      />
      <p className={s.nota}>{EXPLICACION[valor.alcance]}</p>

      {valor.alcance !== "todos" && (
        <>
          <div className={s.fila}>
            <div className={s.buscador}>
              <AppSearchSelect
                key={vuelta}
                options={encontrados.map((m) => ({ id: Number(m.cod), label: `${m.cod} · ${m.nombre}` }))}
                value={null}
                loading={consulta.isFetching}
                onQueryChange={setBusqueda}
                noOptionsText={busqueda ? "Sin resultados" : "Escribí nombre o número de socio"}
                onChange={(v) => {
                  const m = encontrados.find((x) => Number(x.cod) === Number(v));
                  if (!m) return;
                  agregar([{ nro_socio: Number(m.cod), nombre: m.nombre }]);
                  setBusqueda("");
                  setVuelta((n) => n + 1);
                }}
              />
            </div>
            <Button variant="ghost" onClick={() => setPegados((v) => (v === null ? "" : null))}>
              Pegar números
            </Button>
          </div>

          {pegados !== null && (
            <div className={s.pegar}>
              <textarea
                className={c.entrada}
                rows={3}
                value={pegados}
                onChange={(e) => setPegados(e.target.value)}
                placeholder="Números de socio separados por espacios, comas o renglones"
                aria-label="Números de socio"
              />
              <Button
                variant="ghost"
                disabled={numeros.length === 0}
                onClick={() => {
                  agregar(numeros.map((n) => ({ nro_socio: n, nombre: null })));
                  setPegados(null);
                }}
              >
                Sumar a la lista ({numeros.length})
              </Button>
            </div>
          )}

          {valor.medicos.length === 0 ? (
            <p className={s.vacio}>Agregá al menos un médico.</p>
          ) : (
            <ul className={s.lista} aria-label="Médicos de la lista">
              {valor.medicos.map((m) => (
                <li key={m.nro_socio}>
                  <span>{m.nro_socio}{m.nombre ? ` · ${m.nombre}` : ""}</span>
                  <BotonPlano
                    type="button"
                    className={s.quitar}
                    aria-label={`Quitar ${m.nombre ?? m.nro_socio}`}
                    onClick={() => onChange({ ...valor, medicos: valor.medicos.filter((x) => x.nro_socio !== m.nro_socio) })}
                  >
                    <X size={14} aria-hidden="true" />
                  </BotonPlano>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
