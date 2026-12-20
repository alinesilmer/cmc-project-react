// Decoración temporal: para quitarla del todo, borrar esta carpeta y sus imports.
import logoNormal from "@/website/assets/images/logoCMC-web.png";
import logoNavidad from "@/website/assets/images/logonavidad-web.png";
import { hoyISO } from "@/app/shared/lib/fechas";
import styles from "./navidad.module.scss";

/** Último día con decoración (Reyes): al día siguiente se apaga sola. */
const ULTIMO_DIA = "2027-01-06";

export const ES_NAVIDAD = hoyISO() <= ULTIMO_DIA;
export const LOGO_COLEGIO = ES_NAVIDAD ? logoNavidad : logoNormal;
/** El logo con gorro no se recorta en círculo. */
export const CLASE_LOGO = ES_NAVIDAD ? styles.logoConGorro : undefined;
