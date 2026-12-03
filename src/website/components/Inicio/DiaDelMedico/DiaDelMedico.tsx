import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { esDiaDelMedico } from "@/app/shared/lib/fechas";
import { useModal } from "@/website/hooks/useModal";
import Button from "@/website/components/UI/Button/Button";
import escudo from "@/website/assets/images/escudoCMC.webp";
import styles from "./DiaDelMedico.module.scss";
import Festejo from "./Festejo";

const CLAVE_VISTO = "cmc:dia-del-medico";

function yaVisto(): boolean {
  try {
    return sessionStorage.getItem(CLAVE_VISTO) === "1";
  } catch {
    return false;
  }
}

function marcarVisto() {
  try {
    sessionStorage.setItem(CLAVE_VISTO, "1");
  } catch {
    // Sin almacenamiento sólo se vuelve a mostrar en la próxima visita.
  }
}

/** Parte un texto en letras que suben una por una. */
function letras(texto: string) {
  let i = 0;
  return texto.split(" ").map((palabra, p) => (
    <span key={p}>
      {p > 0 && " "}
      <span className={styles.palabra}>
        {[...palabra].map((letra) => (
          <span key={i} className={styles.letra} style={{ "--i": i++ } as CSSProperties}>
            {letra}
          </span>
        ))}
      </span>
    </span>
  ));
}

/** El saludo del Día del Médico: una tarjeta que se abre sobre el Inicio y se puede cerrar. */
export default function DiaDelMedico() {
  const [abierto, setAbierto] = useState(() => esDiaDelMedico() && !yaVisto());

  const cerrar = () => {
    marcarVisto();
    setAbierto(false);
  };
  useModal(abierto, cerrar);

  if (!abierto) return null;

  return createPortal(
    <div className={styles.fondo} onClick={cerrar} role="presentation">
      <Festejo />
      <div
        className={styles.tarjeta}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dia-del-medico-titulo"
      >
        <div className={styles.sello} aria-hidden="true">
          <svg viewBox="0 0 148 148">
            <defs>
              <path id="dia-del-medico-aro" d="M74 74m-60 0a60 60 0 1 1 120 0a60 60 0 1 1 -120 0" />
            </defs>
            <text>
              <textPath href="#dia-del-medico-aro" textLength={372}>
                COLEGIO MÉDICO · CORRIENTES · 3 DE DICIEMBRE ·
              </textPath>
            </text>
          </svg>
          <img src={escudo} alt="" width={76} height={76} />
        </div>

        <Button variant="plano" className={styles.cerrar} onClick={cerrar} aria-label="Cerrar" autoFocus>
          <X aria-hidden="true" />
        </Button>

        <h2 id="dia-del-medico-titulo" className={styles.titulo} aria-label="Feliz Día del Médico">
          <span aria-hidden="true">
            <span className={styles.renglon}>{letras("FELIZ DÍA DEL")}</span>
            <span className={styles.brillo}>MÉDICO</span>
          </span>
        </h2>
        <p className={styles.texto}>
          Su vocación sostiene la salud de toda una provincia. Gracias por cada guardia, cada consulta y cada abrazo.
        </p>
        <span className={styles.firma}>Con afecto, su Colegio</span>
      </div>
    </div>,
    document.body
  );
}
