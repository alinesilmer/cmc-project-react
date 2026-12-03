import { HeartPulse } from "lucide-react";
import s from "./SaludoDiaDelMedico.module.scss";

/** El saludo del Día del Médico en el inicio del socio, pegado debajo de la barra. */
export default function SaludoDiaDelMedico() {
  return (
    <aside className={s.saludo}>
      <span className={s.icono} aria-hidden="true">
        <HeartPulse size={30} />
      </span>
      <div>
        <h2 className={s.titulo}>¡Feliz Día del Médico!</h2>
        <p className={s.texto}>Gracias por tanta vocación. Con afecto, su Colegio.</p>
      </div>
      <span className={s.fecha}>3 de diciembre</span>
    </aside>
  );
}
