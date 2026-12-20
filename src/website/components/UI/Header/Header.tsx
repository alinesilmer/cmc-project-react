import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { User, Menu, X } from "lucide-react";
import NavEscritorio from "./NavEscritorio";
import NavMovil from "./NavMovil";
import { useIrAlSistema } from "@/website/hooks/useIrAlSistema";
import { CLASE_LOGO, LOGO_COLEGIO } from "@/app/features/navidad/temporada";
import { Guirnalda } from "@/app/features/navidad/Decoraciones";
import Button from "../Button/Button";
import styles from "./Header.module.scss";

/** Cabecera del sitio: el nombre, el menú y el acceso, fija arriba. */
export default function Header() {
  const { pathname } = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [scrolleado, setScrolleado] = useState(false);
  const { ir } = useIrAlSistema();

  useEffect(() => {
    const medir = () => setScrolleado(window.scrollY > 40);
    medir();
    window.addEventListener("scroll", medir, { passive: true });
    return () => window.removeEventListener("scroll", medir);
  }, []);

  // Cambiar de página cierra el menú del celular.
  useEffect(() => {
    setMenuAbierto(false);
  }, [pathname]);

  const ingresar = () => {
    setMenuAbierto(false);
    ir();
  };

  return (
    <header className={`${styles.header} ${scrolleado ? styles.scrolleado : ""}`}>
      <div className={styles.contenedor}>
        <Link to="/" className={styles.marca} aria-label="Colegio Médico de Corrientes, inicio">
          <img src={LOGO_COLEGIO} alt="" width={52} height={52} className={CLASE_LOGO} />
          <span className={styles.nombre}>
            Colegio Médico
            <small>de Corrientes</small>
          </span>
        </Link>

        <NavEscritorio />

        <div className={styles.derecha}>
          {/* El mismo botón que «Asociarme»: amarillo, del componente compartido. */}
          <Button
            variant="secondary"
            className={styles.ingresar}
            iconoIzquierda={<User aria-hidden="true" />}
            onClick={ingresar}
            aria-label="Ingresar"
          >
            <span className={styles.ingresarTexto}>Ingresar</span>
          </Button>

          <Button variant="plano"
            type="button"
            className={styles.hamburguesa}
            onClick={() => setMenuAbierto((v) => !v)}
            aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuAbierto}
            aria-controls="mobile-menu"
          >
            {menuAbierto ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {menuAbierto && <NavMovil onCerrar={() => setMenuAbierto(false)} onIngresar={ingresar} />}
      <Guirnalda />
    </header>
  );
}
