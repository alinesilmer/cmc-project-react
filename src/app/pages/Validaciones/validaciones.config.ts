// Catálogo de obras sociales del validador.

import { consultarAfiliadoMedicus, consultarAfiliadoNobis } from "./validaciones.api";
import type {
  CampoConfig,
  ConsultaEnVivoResultado,
  ObraSocialConfig,
} from "./validaciones.types";

import logoBoreal from "../../assets/obras-sociales/boreal.png";
import logoIoscor from "../../assets/obras-sociales/ioscor.jpg";
import logoIosfa from "../../assets/obras-sociales/iosfa.jpg";
import logoIssunne from "../../assets/obras-sociales/issunne.png";
import logoMedicus from "../../assets/obras-sociales/medicus.png";
import logoMedife from "../../assets/obras-sociales/medife.jpg";
import logoNobis from "../../assets/obras-sociales/nobis.png";
import logoOmint from "../../assets/obras-sociales/omint.png";
import logoOsdepym from "../../assets/obras-sociales/osdepym.png";
import logoOspjn from "../../assets/obras-sociales/ospjn.jpg";
import logoOspm from "../../assets/obras-sociales/ospm.jpg";
import logoPrevencion from "../../assets/obras-sociales/prevencion.jpg";
import logoSancor from "../../assets/obras-sociales/sancor.jpg";
import logoSwiss from "../../assets/obras-sociales/swiss-medical.png";
import logoUpcn from "../../assets/obras-sociales/upcn.png";

// ─── Campos reutilizados entre obras sociales ─────────────────────────────────

const campoCodigo: CampoConfig = {
  name: "codigo",
  label: "Código de prestación",
  tipo: "codigo",
  required: true,
  placeholder: "Buscá por código o descripción"
};

const campoNombreAfiliado: CampoConfig = {
  name: "nombreAfiliado",
  label: "Nombre y apellido del afiliado",
  tipo: "texto",
  required: true,
  maxLength: 40,
  uppercase: true,
  placeholder: "Nombre completo",
};

/** Igual que el cartel verde/rojo de "Afiliado ACTIVO" del legacy de Nobis (`nobis.php`): consulta `ConsultarAfiliado` en vivo y no bloquea nada . */
async function consultarAfiliadoNobisEnVivo(
  valor: string
): Promise<ConsultaEnVivoResultado> {
  const r = await consultarAfiliadoNobis(valor);
  if (!r.encontrado) return { ok: false, texto: "Afiliado no encontrado." };
  const partes = [r.activo ? "Afiliado ACTIVO." : "Afiliado NO activo."];
  if (r.nombre) partes.push(r.nombre);
  if (r.estado) partes.push(`(${r.estado})`);
  return { ok: r.activo, texto: partes.join(" ") };
}

/** Elegibilidad de Medicus: además de avisar si está activo, dice a cuál de las dos Medicus se carga. No bloquea nada. */
async function consultarAfiliadoMedicusEnVivo(
  valor: string
): Promise<ConsultaEnVivoResultado> {
  const r = await consultarAfiliadoMedicus(valor);
  if (!r.consultado) return { ok: false, texto: r.estado || "No se pudo consultar a Medicus." };
  const partes = [r.activo ? "Afiliado ACTIVO." : "Afiliado NO activo."];
  if (r.nombre) partes.push(r.nombre);
  if (r.plan) partes.push(`· Plan ${r.plan}`);
  if (!r.activo && r.estado) partes.push(`(${r.estado})`);
  return { ok: r.activo, texto: partes.join(" "), obraSocial: r.obra_social };
}

// ─── Catálogo ─────────────────────────────────────────────────────────────────

export const OBRAS_SOCIALES: ObraSocialConfig[] = [
  {
    slug: "sancor",
    nombre: "Sancor Salud",
    codigo: 411,
    otrosCodigos: [158, 273],
    modo: "integrada",
    estado: "operativa",
    validacion: "online",
    protocolo: "SOAP · HL7 v2.4",
    color: "#0f7b3f",
    logo: logoSancor,
    cargaImplementada: true,
    descripcion:
      "Autorización en línea contra el autorizador de Sancor. Requiere el token de la credencial del afiliado.",
    codigosBloqueados: ["180164", "180150"],
    campos: [
      {
        name: "nroAfiliado",
        label: "Número de afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 10,
        placeholder: "0012345678",
        hint: "Número principal / dígito verificador",
        sufijo: { name: "barraAfiliado", maxLength: 2, placeholder: "00" },
      },
      {
        name: "token",
        label: "Token de la credencial",
        tipo: "numerico",
        required: true,
        maxLength: 4,
        placeholder: "1234",
        hint: "4 dígitos que muestra la app del afiliado",
      },
      campoCodigo,
    ],
  },
  {
    slug: "ospjn",
    nombre: "OSPJN · Poder Judicial",
    codigo: 151,
    otrosCodigos: [360],
    modo: "integrada",
    estado: "operativa",
    validacion: "online",
    protocolo: "REST",
    color: "#1f3a93",
    logo: logoOspjn,
    cargaImplementada: true,
    descripcion:
      "Validación de afiliado y autorización en línea contra el servicio de la Obra Social del Poder Judicial de la Nación.",
    campos: [
      {
        name: "nroAfiliado",
        label: "Número de afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 6,
        placeholder: "000000",
        hint: "Número de afiliado / orden familiar",
        sufijo: { name: "barraAfiliado", maxLength: 2, placeholder: "00" },
      },
      campoCodigo,
    ],
  },
  {
    slug: "nobis",
    nombre: "Nobis Salud",
    // 62, no 402. El 402 nunca existió: ni en `obras_sociales`, ni en el nomenclador, ni en el sistema viejo .
    codigo: 62,
    modo: "integrada",
    estado: "operativa",
    validacion: "online",
    protocolo: "SOAP · Gecros",
    color: "#7b2d8b",
    logo: logoNobis,
    cargaImplementada: true,
    descripcion:
      "Autorización en línea contra el servicio Gecros de Nobis. Requiere el token de la credencial.",
    campos: [
      {
        name: "nroAfiliado",
        label: "Número de afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 20,
        placeholder: "Número de credencial",
        // Mismo cartel que tenía el legacy debajo del campo: activo/inactivo en vivo.
        consultaEnVivo: { minLength: 6, consultar: consultarAfiliadoNobisEnVivo },
      },
      {
        name: "token",
        label: "Token de la credencial",
        tipo: "numerico",
        required: true,
        // 6, no 4. Los tokens de Nobis son de 6 dígitos (290894, 666766).
        maxLength: 6,
        placeholder: "123456",
        hint: "6 dígitos que muestra la credencial del afiliado",
      },
      campoCodigo,
      {
        name: "cantidad",
        label: "Cantidad",
        tipo: "entero",
        required: true,
        min: 1,
        max: 99,
        placeholder: "1",
      },
    ],
  },
  {
    slug: "ospm",
    nombre: "OSPM · Personal Marítimo",
    codigo: 433,
    modo: "integrada",
    estado: "operativa",
    validacion: "online",
    protocolo: "REST",
    color: "#0b7285",
    logo: logoOspm,
    cargaImplementada: true,
    avisoMedico: "El paciente debe llevar bono de consulta para ser atendido",
    descripcion:
      "Validación por DNI del afiliado. El sistema resuelve el padrón y devuelve la autorización.",
    campos: [
      {
        name: "dni",
        label: "DNI afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 8,
        placeholder: "30123456",
        hint: "Sin puntos ni espacios",
      },
      campoCodigo,
    ],
  },
  {
    slug: "omint",
    nombre: "Omint",
    codigo: 243,
    otrosCodigos: [227],
    modo: "integrada",
    estado: "operativa",
    validacion: "manual",
    color: "#e2711d",
    logo: logoOmint,
    cargaImplementada: true,
    descripcion:
      "Carga de prestaciones ya autorizadas por Omint. El comprobante se rinde con el período mensual.",
    campos: [
      campoNombreAfiliado,
      {
        name: "nroAfiliado",
        label: "Número de afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 20,
        placeholder: "99999999999999",
        hint: "Hasta 20 dígitos",
      },
      campoCodigo,
    ],
  },
  {
    slug: "boreal",
    nombre: "Boreal Salud",
    codigo: 285,
    modo: "integrada",
    estado: "operativa",
    validacion: "manual",
    color: "#2c8c5a",
    logo: logoBoreal,
    cargaImplementada: true,
    descripcion:
      "Carga manual con el número de validación obtenido en el portal de Boreal. Permite adjuntar la orden en PDF.",
    permiteAdjuntarOrden: true,
    campos: [
      {
        name: "nroValidacion",
        label: "Número de validación",
        tipo: "numerico",
        required: true,
        maxLength: 20,
        placeholder: "Número que devolvió Boreal",
        hint: "Es el número de autorización que entrega el portal de Boreal",
      },
      campoNombreAfiliado,
      {
        name: "nroAfiliado",
        label: "Número de afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 20,
        placeholder: "12345678901234",
        sufijo: { name: "barraAfiliado", maxLength: 2, placeholder: "00" },
      },
      campoCodigo,
      {
        name: "coseguro",
        label: "Coseguro",
        tipo: "moneda",
        required: false,
        placeholder: "0,00",
        hint: "Opcional: si lo dejás vacío se carga sin coseguro",
      },
    ],
  },

  {
    slug: "medicus",
    nombre: "Medicus",
    // Dos obras sociales en una tarjeta: 373 (Medicus) y 372 (Medicus Fuerzas de Seguridad).
    codigo: 373,
    otrosCodigos: [372],
    variantes: [
      { codigo: 373, nombre: "Medicus" },
      { codigo: 372, nombre: "Medicus Fuerzas de Seguridad" },
    ],
    muestraCoseguro: true,
    muestraDetalle: true,
    modo: "integrada",
    estado: "operativa",
    validacion: "online",
    protocolo: "REST · HL7 v2.4 (Traditum)",
    color: "#004b8d",
    logo: logoMedicus,
    cargaImplementada: true,
    descripcion:
      "Autorización en línea contra Medicus a través de Traditum, para Medicus y Medicus Fuerzas de Seguridad.",
    campos: [
      {
        name: "nroAfiliado",
        label: "Número de afiliado",
        tipo: "numerico",
        required: true,
        maxLength: 13,
        placeholder: "Número de credencial",
        hint: "La credencial completa, sin guiones ni espacios",
        consultaEnVivo: { minLength: 6, consultar: consultarAfiliadoMedicusEnVivo },
      },
      campoCodigo,
    ],
  },

  // ── Portales externos ──────────────────────────────────────────────────────
  // Estas obras sociales no se validan desde el panel: en `menu.php` el enlace sale del sitio del Colegio hacia el portal de la obra social.
  {
    slug: "ioscor",
    nombre: "IOSCOR",
    codigo: null,
    otrosCodigos: [304],
    modo: "externa",
    estado: "operativa",
    color: "#1d6fb8",
    logo: logoIoscor,
    descripcion: "Validá en el portal de socios de IOSCOR con tu usuario de prestador.",
    url: "https://socios.comecorammeco.com/users/login",
  },
  {
    slug: "iosfa",
    nombre: "OSFA",
    codigo: null,
    otrosCodigos: [8],
    modo: "externa",
    estado: "operativa",
    color: "#0d5c63",
    logo: logoIosfa,
    descripcion: "Validador web de la Obra Social de las Fuerzas Armadas.",
    // Por https el validador atiende en el puerto de siempre; el 5080 es sólo el de http.
    url: "https://validador.iosfa.gob.ar/Login/Login.aspx",
    requisitos: {
      titulo: "Documentación obligatoria",
      items: ["Recetario con membrete o con bono", "Validación Obligatoria"],
      motivo: "Sin los dos, el Colegio Médico de Corrientes no puede presentar la prestación.",
    },
    guia: {
      chip: "Usuario",
      titulo: "OSFA — Usuario",
      // El dato no va acá: este archivo termina en el bundle público.
      credencialesRemotas: true,
      pasos: ["Ingresá con este usuario, escrito CON GUIONES."],
      enlace: { href: "https://validador.iosfa.gob.ar/Login/Login.aspx", texto: "Ir a OSFA" },
    },
  },
  {
    slug: "issunne",
    nombre: "ISSUNNE",
    codigo: null,
    otrosCodigos: [81],
    modo: "externa",
    estado: "operativa",
    color: "#8a1538",
    logo: logoIssunne,
    descripcion: "Portal del prestador del Instituto de Seguridad Social de la UNNE.",
    url: "https://portaldelprestador.issunne.unne.edu.ar/",
  },
  {
    slug: "medife",
    nombre: "Medifé",
    codigo: 296,
    otrosCodigos: [377, 380, 388],
    modo: "externa",
    estado: "operativa",
    color: "#00a99d",
    logo: logoMedife,
    descripcion: "Validación a través de Traditum, la plataforma que usa Medifé.",
    url: "https://menu.traditum.com/View/Main.aspx",
    guia: {
      chip: "Usuario y clave",
      titulo: "Medifé — Usuario y clave",
      credencialesRemotas: true,
      pasos: ["Ingresá a Traditum con este usuario y clave."],
      enlace: { href: "https://menu.traditum.com/View/Main.aspx", texto: "Ir a Traditum" },
    },
  },
  {
    slug: "osdepym",
    nombre: "OSDEPYM",
    codigo: 423,
    modo: "externa",
    estado: "operativa",
    color: "#16603a",
    logo: logoOsdepym,
    descripcion:
      "Portal de prestadores de OSDEPYM, con tu usuario propio.",
    url: "https://portal-prestadores.osdepym.com.ar/",
  },
  {
    slug: "prevencion-salud",
    nombre: "Prevención Salud",
    codigo: 103,
    modo: "externa",
    estado: "operativa",
    color: "#e30613",
    logo: logoPrevencion,
    descripcion:
      "Las prestaciones se cargan desde el panel subiendo el reporte de facturación de Prevención Salud.",
    // El backend todavía no conoce la 103: `obras.POR_NRO` no la tiene.
    cargaImplementada: false,
    // Sólo el Colegio entra por acá (sube el reporte de facturación de todo el padrón).
    rutaPanel: "/panel/validaciones/prevencion-salud",
    url: "https://autogestionprestadores.prevencionsalud.com.ar/",
    guia: {
      chip: "Usuario y clave",
      titulo: "Prevención Salud — Usuario y clave",
      credencialesRemotas: true,
      pasos: ["Ingresá a la autogestión de prestadores con este usuario y clave."],
      enlace: { href: "https://autogestionprestadores.prevencionsalud.com.ar/", texto: "Ir a Prevención Salud" },
    },
  },
  {
    slug: "swiss-medical",
    nombre: "Swiss Medical",
    codigo: 256,
    modo: "externa",
    estado: "operativa",
    color: "#c8102e",
    logo: logoSwiss,
    descripcion:
      "Las prestaciones y órdenes se cargan en el portal de prestadores de Swiss Medical, con tu usuario propio.",
    // Sólo el Colegio entra por acá: Swiss manda un reporte mensual de todo el padrón y esta pantalla lo reparte entre los efectores.
    rutaPanel: "/panel/validaciones/swiss-medical",
    url: "https://www.swissmedical.com.ar/prestadores/",
    nota: "¿Todavía no tenés usuario? El Colegio te da tu N° de Prestador y la guía de registro paso a paso.",
    guia: {
      chip: "Guía de registro",
      titulo: "Swiss Medical — Guía de registro",
      aviso:
        "¿Ya estás registrado? No necesitás volver a registrarte: ingresá con tu usuario para cargar tus prestaciones u órdenes.",
      intro:
        "Guía paso a paso para registrarte en el portal de Swiss Medical y cargar tus prestaciones u órdenes.",
      pasos: [
        "Abrí la guía en PDF con el botón de abajo.",
        "Seguí los pasos para crear tu usuario en el portal de prestadores de Swiss Medical.",
        "Una vez registrado, ingresá para cargar tus prestaciones u órdenes.",
      ],
      enlace: { href: "/swiss_registro.pdf", texto: "Ver la guía en PDF" },
      pie: "Tu N° de Prestador te lo da el Colegio Médico: pedilo por mesa de ayuda si no lo tenés.",
    },
  },
  {
    slug: "upcn",
    nombre: "UPCN · Unión Personal",
    codigo: null,
    otrosCodigos: [122, 216],
    modo: "externa",
    estado: "operativa",
    color: "#c4973a",
    logo: logoUpcn,
    descripcion:
      "Centro de atención de Unión Personal. Consultá en el Colegio el usuario y la clave compartida.",
    url: "https://centro.unionpersonal.com.ar/appHMS/ca_web_prod/login.php",
    nota: "Cargá sólo el número de afiliado, la versión de credencial y el plan; después el código de consulta 420101.",
    requisitos: {
      titulo: "Requisitos obligatorios",
      items: ["Token web", "N° de afiliado sin el último número", "Versión de la credencial", "Plan"],
      motivo: "Sin estos datos el portal no autoriza la prestación.",
    },
    guia: {
      chip: "Usuario y clave",
      titulo: "Unión Personal — Usuario y clave",
      // El usuario y la clave no van acá: este archivo termina en el bundle público.
      credencialesRemotas: true,
      intro:
        "Ingresá al portal de Unión Personal con estos datos y seguí estos pasos para autorizar una prestación.",
      pasos: [
        "Entrá a Menú → Autorizaciones → Prestaciones.",
        "Completá solamente el N° de afiliado SIN EL ÚLTIMO NÚMERO, la versión de la credencial y el plan. Después el código de consulta 420101 y presioná Autorizar.",
        "Completá todos los datos en un recetario con membrete y en el campo N° de autorización de referencia.",
      ],
      enlace: {
        href: "https://centro.unionpersonal.com.ar/appHMS/ca_web_prod/login.php",
        texto: "Ir a Unión Personal",
      },
    },
  },
];

export const getObraSocial = (slug?: string) =>
  OBRAS_SOCIALES.find((os) => os.slug === slug);

/** Se validan fuera del panel (portal de la obra social o página del Colegio). */
export const OBRAS_EXTERNAS = OBRAS_SOCIALES.filter((os) => os.modo === "externa");

/** Números del catálogo que ya tienen carpeta propia; el resto va a la solapa «Otros». */
export const CODIGOS_CON_CARPETA = new Set(
  OBRAS_SOCIALES.flatMap((os) => [...(os.codigo === null ? [] : [os.codigo]), ...(os.otrosCodigos ?? [])])
);

/** Tampoco van a «Otros»: Farmacia con coseguro (30) y la de prueba (888). */
export const OCULTAS_EN_OTROS = new Set([30, 888]);

/** Destino de la tarjeta de una obra social. */
export const destinoObraSocial = (
  os: ObraSocialConfig,
  esMedico: boolean
): { href: string; tipo: "panel" | "cmc" | "portal" } => {
  if (os.rutaPanel && !esMedico) return { href: os.rutaPanel, tipo: "panel" };
  if (os.modo === "integrada")
    return { href: `/panel/validaciones/${os.slug}`, tipo: "panel" };
  if (os.sitioCmc) return { href: os.sitioCmc, tipo: "cmc" };
  return { href: os.url ?? "#", tipo: "portal" };
};
