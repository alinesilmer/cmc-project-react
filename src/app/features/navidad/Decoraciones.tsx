import { TreePine } from "lucide-react";
import { ES_NAVIDAD } from "./temporada";
import styles from "./navidad.module.scss";

/** Lucecitas que cuelgan del borde de abajo de una barra. */
export function Guirnalda() {
  if (!ES_NAVIDAD) return null;
  return (
    <div className={styles.guirnalda} aria-hidden="true">
      <span />
    </div>
  );
}

/** Nieve suave detrás del contenido; el contenedor necesita `isolation` y `overflow: hidden`. */
export function Nieve() {
  if (!ES_NAVIDAD) return null;
  return <div className={styles.nieve} aria-hidden="true" />;
}

export function SaludoFiestas() {
  if (!ES_NAVIDAD) return null;
  return (
    <p className={styles.saludo}>
      <TreePine aria-hidden="true" />
      ¡Felices fiestas!
    </p>
  );
}
