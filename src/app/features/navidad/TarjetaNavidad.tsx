import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import Button from "@/website/components/UI/Button/Button";
import { useModal } from "@/website/hooks/useModal";
import { ES_NAVIDAD } from "./temporada";
import styles from "./TarjetaNavidad.module.scss";

const CLAVE = "cmc:tarjeta-navidad";
const RUTA = `${import.meta.env.BASE_URL}navidad/tarjeta.html`;

/** Saludo de fin de año: se muestra una vez por visita, sólo en temporada. */
export default function TarjetaNavidad() {
  const [abierta, setAbierta] = useState(() => ES_NAVIDAD && !sessionStorage.getItem(CLAVE));

  const cerrar = useCallback(() => {
    sessionStorage.setItem(CLAVE, "1");
    setAbierta(false);
  }, []);

  // El servidor prohíbe enmarcar páginas: se baja el HTML y se muestra con srcDoc.
  const [html, setHtml] = useState("");
  useEffect(() => {
    if (!abierta) return;
    const control = new AbortController();
    fetch(RUTA, { signal: control.signal })
      .then((r) => (r.ok ? r.text() : ""))
      .then(setHtml)
      .catch(() => {});
    return () => control.abort();
  }, [abierta]);

  if (!abierta || !html) return null;
  return <Ventana html={html} onCerrar={cerrar} />;
}

function Ventana({ html, onCerrar }: { html: string; onCerrar: () => void }) {
  useModal(true, onCerrar);

  return createPortal(
    <div className={styles.fondo} onClick={onCerrar}>
      <div
        className={styles.ventana}
        role="dialog"
        aria-modal="true"
        aria-label="Saludo de fin de año"
        onClick={(e) => e.stopPropagation()}
      >
        <Button variant="plano" type="button" className={styles.cerrar} onClick={onCerrar} aria-label="Cerrar" autoFocus>
          <X aria-hidden="true" />
        </Button>
        <iframe
          className={styles.tarjeta}
          srcDoc={html}
          title="Tarjeta de Navidad del Colegio Médico de Corrientes"
          // Con el foco dentro de la tarjeta, Esc no llega a la página.
          onLoad={(e) =>
            e.currentTarget.contentWindow?.addEventListener("keydown", (tecla) => {
              if (tecla.key === "Escape") onCerrar();
            })
          }
        />
      </div>
    </div>,
    document.body
  );
}
