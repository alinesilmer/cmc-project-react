import { useState, type CSSProperties } from "react";
import styles from "./DiaDelMedico.module.scss";

function crearPiezas() {
  return Array.from({ length: 56 }, (_, i) => {
    const angulo = Math.random() * Math.PI * 2;
    const radio = 260 + Math.random() * 420;
    return {
      signo: i % 3 ? "+" : "•",
      estilo: {
        "--x": `${Math.cos(angulo) * radio * 1.35}px`,
        "--y": `${Math.sin(angulo) * radio * 0.65 - 60}px`,
        "--r": `${Math.random() * 540 - 270}deg`,
        "--t": `${14 + Math.random() * 26}px`,
        "--dur": `${4.5 + Math.random() * 3}s`,
        "--d": `${0.8 + Math.random() * 3}s`,
      } as CSSProperties,
    };
  });
}

/** Los rayos que giran y la lluvia de cruces detrás de la tarjeta. */
export default function Festejo() {
  const [piezas] = useState(crearPiezas);

  return (
    <div className={styles.festejo} aria-hidden="true">
      <div className={styles.rayos} />
      {piezas.map((pieza, i) => (
        <span key={i} className={styles.papel} style={pieza.estilo}>
          {pieza.signo}
        </span>
      ))}
    </div>
  );
}
