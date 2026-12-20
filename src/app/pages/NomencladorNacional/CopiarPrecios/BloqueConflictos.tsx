import { useMemo, useState } from "react";

import styles from "./CopiarPrecios.module.scss";
import Paginador from "@/app/components/ui/Paginador/Paginador";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import { TITULO_PASO, type BloqueCopia, type OmitidoCopia } from "./copiarPrecios.api";

const PAGE_SIZE = 25;

export function Omitidos({ omitidos }: { omitidos: OmitidoCopia[] }) {
  if (!omitidos.length) return null;
  const total = omitidos.reduce((n, o) => n + o.cantidad, 0);
  return (
    <details className={styles.omitidos}>
      <summary>{total} no se copian: ver por qué</summary>
      <ul>
        {omitidos.map((o) => (
          <li key={o.motivo}>
            <b>{o.cantidad}</b> · {o.motivo}
            <span className={styles.sub}>
              {o.codigos.join(", ")}
              {o.cantidad > o.codigos.length ? "…" : ""}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

type Props = {
  bloque: BloqueCopia;
  elegidas: Set<string>;
  /** Marca o desmarca esas claves. */
  onElegir: (claves: string[], sobrescribir: boolean) => void;
  disabled: boolean;
};

/** Un bloque de la vista previa: cuánto se crea, qué se omite y, fila por fila, lo que ya existe en el destino. */
export default function BloqueConflictos({ bloque, elegidas, onElegir, disabled }: Props) {
  const [texto, setTexto] = useState("");
  const [page, setPage] = useState(1);

  const filtrados = useMemo(() => {
    const q = texto.trim().toLowerCase();
    if (!q) return bloque.conflictos;
    return bloque.conflictos.filter((c) =>
      [c.codigo, c.descripcion, c.bloqueo, c.aviso, ...c.cambios.map((x) => x.campo)]
        .some((v) => v?.toLowerCase().includes(q)),
    );
  }, [bloque.conflictos, texto]);
  const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const actual = Math.min(page, totalPages);
  const pagina = filtrados.slice((actual - 1) * PAGE_SIZE, actual * PAGE_SIZE);

  const posibles = filtrados.filter((c) => !c.bloqueo).map((c) => c.clave);
  const marcadas = bloque.conflictos.filter((c) => elegidas.has(c.clave)).length;
  const bloqueadas = bloque.conflictos.filter((c) => c.bloqueo).length;

  return (
    <section className={styles.tablaPanel} aria-label={TITULO_PASO[bloque.paso]}>
      <header className={styles.bloqueCabecera}>
        <h2>{TITULO_PASO[bloque.paso]}</h2>
        <span className={`${styles.pill} ${styles.ok}`}>{bloque.nuevos} se crean</span>
        {bloque.conflictos.length > 0 && (
          <span className={`${styles.pill} ${styles.warn}`}>
            {bloque.conflictos.length} ya existen distintos · {marcadas} se sobrescriben
          </span>
        )}
        {bloqueadas > 0 && <span className={`${styles.pill} ${styles.bad}`}>{bloqueadas} no se pueden sobrescribir</span>}
        {bloque.iguales > 0 && <span className={styles.pill}>{bloque.iguales} ya están iguales</span>}
      </header>

      <Omitidos omitidos={bloque.omitidos} />

      {bloque.conflictos.length > 0 && (
        <>
          <div className={styles.barra}>
            <input
              type="search"
              className={styles.input}
              placeholder="Buscar código, descripción o motivo"
              aria-label={`Buscar en ${TITULO_PASO[bloque.paso]}`}
              value={texto}
              onChange={(e) => { setTexto(e.target.value); setPage(1); }}
            />
            <span className={styles.grow} />
            <BotonPlano type="button" className={styles.btnSecondary} disabled={disabled || !posibles.length} onClick={() => onElegir(posibles, true)}>
              Marcar {texto ? "los filtrados" : "todos"}
            </BotonPlano>
            <BotonPlano type="button" className={styles.btnSecondary} disabled={disabled || !marcadas} onClick={() => onElegir(filtrados.map((c) => c.clave), false)}>
              Desmarcar {texto ? "los filtrados" : "todos"}
            </BotonPlano>
          </div>
          <div className={styles.tablaWrap}>
            <Tabla className={styles.tabla}>
              <thead>
                <tr>
                  <th>Sobrescribir</th>
                  <th>{bloque.paso === "galenos" ? "Galeno" : "Código"}</th>
                  <th>Qué cambia (destino hoy → origen)</th>
                </tr>
              </thead>
              <tbody>
                {pagina.map((c) => {
                  const marcada = elegidas.has(c.clave);
                  return (
                    <tr key={c.clave} className={marcada ? styles.marcada : undefined}>
                      <td className={styles.colCheck}>
                        <input
                          type="checkbox"
                          aria-label={`Sobrescribir ${c.codigo}`}
                          checked={marcada}
                          disabled={disabled || !!c.bloqueo}
                          onChange={(e) => onElegir([c.clave], e.target.checked)}
                        />
                      </td>
                      <td className={styles.colCodigo}>
                        <b>{c.codigo}</b>
                        {c.descripcion && <span className={styles.sub}>{c.descripcion}</span>}
                      </td>
                      <td>
                        <ul className={styles.cambios}>
                          {c.cambios.map((x) => (
                            <li key={x.campo}>
                              <span className={styles.campoCambio}>{x.campo}</span>
                              <span className={styles.antes}>{x.destino}</span>
                              <span aria-hidden="true">→</span>
                              <span className={styles.despues}>{x.origen}</span>
                            </li>
                          ))}
                        </ul>
                        {c.bloqueo && <span className={styles.bloqueo}>{c.bloqueo}</span>}
                        {c.aviso && <span className={styles.aviso}>{c.aviso}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabla>
          </div>
          {totalPages > 1 && <Paginador pagina={actual} totalPaginas={totalPages} onCambiar={setPage} />}
        </>
      )}
    </section>
  );
}
