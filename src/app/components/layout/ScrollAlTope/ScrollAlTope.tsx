import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

type Props = {
  /** La URL actual es la capa de edición de facturación, que se dibuja encima del listado sin cambiar de pantalla. */
  enCapa: boolean;
};

/** Al pasar a otra pantalla del panel, la página empieza arriba y no donde estaba la anterior. */
export default function ScrollAlTope({ enCapa }: Props) {
  const { pathname, hash } = useLocation();
  const primera = useRef(true);
  const veniaDeCapa = useRef(false);

  // Layout effect y antes que las rutas: las pantallas que restauran su posición (ver `useRestaurarPosicion`) corren después y la pisan a ella, no al revés.
  useLayoutEffect(() => {
    const salta = !primera.current && !hash && !enCapa && !veniaDeCapa.current && pathname.startsWith("/panel");
    primera.current = false;
    // Abrir o cerrar la capa no es cambiar de pantalla: el listado de abajo tiene que quedar donde estaba.
    veniaDeCapa.current = enCapa;
    if (salta) window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash, enCapa]);

  return null;
}
