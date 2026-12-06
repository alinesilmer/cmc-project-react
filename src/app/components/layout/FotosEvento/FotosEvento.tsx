import { ExternalLink, Images } from "lucide-react";

import s from "./FotosEvento.module.scss";

/** Carpeta de Drive con las fotos; si queda vacía, el aviso no se muestra. */
const URL_FOTOS = "https://drive.google.com/drive/folders/1q643CWHXwy0HFNJ5pBk0kw5yniYw1IpM?usp=drive_link";

export default function FotosEvento({ className = "" }: { className?: string }) {
  if (!URL_FOTOS) return null;

  return (
    <a className={`${s.aviso} ${className}`} href={URL_FOTOS} target="_blank" rel="noopener noreferrer">
      <span className={s.icono}>
        <Images size={26} />
      </span>
      <span className={s.titulo}>Entrega de Medallas 2026</span>
      <span className={s.accion}>
        Ver fotos
        <ExternalLink size={16} />
      </span>
    </a>
  );
}
