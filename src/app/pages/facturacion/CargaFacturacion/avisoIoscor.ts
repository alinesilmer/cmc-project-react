import { formatMoney, parseMoney } from "../money";
import type { CargaCtx } from "./useCargaFacturacion";

/** Al editar en IOSCOR, qué pasa al guardar con los datos que el formulario no muestra. null = nada que avisar. */
export function avisoIoscor(ctx: CargaCtx): string | null {
  const { isEdit, esIoscor, conservaGuardado, guardado, codClinica, clinicaPreset, autorizacion, coseguro, tipoCalculo, ayudantes, pediatra } = ctx;
  if (!isEdit || !esIoscor || !guardado) return null;

  const datos: string[] = [];
  const equipo = ayudantes.length === 1 ? "1 ayudante" : `${ayudantes.length} ayudantes`;

  if (conservaGuardado) {
    if (codClinica != null) datos.push(`clínica ${clinicaPreset ?? codClinica}`);
    const autorizaciones = [autorizacion, ...ayudantes.map((a) => a.autorizacion), pediatra?.autorizacion ?? ""]
      .map((a) => a.trim())
      .filter(Boolean);
    if (autorizaciones.length > 0) datos.push(`autorización ${[...new Set(autorizaciones)].join(", ")}`);
    if (parseMoney(coseguro) > 0) datos.push(`coseguro ${formatMoney(parseMoney(coseguro))}`);
    if (tipoCalculo === "M" || ayudantes.some((a) => a.tipoCalculo === "M") || pediatra?.tipoCalculo === "M") {
      datos.push("importes cargados a mano");
    }
    if (ayudantes.length > 0) datos.push(equipo);
    return datos.length === 0
      ? null
      : `Esta prestación ya tenía datos que en IOSCOR no se cargan. Se conservan al guardar: ${datos.join(" · ")}.`;
  }

  // La prestación era de otra O.S. y se está pasando a IOSCOR.
  if (guardado.codClinica != null) datos.push("la clínica");
  if (guardado.autorizacion.trim()) datos.push(`la autorización ${guardado.autorizacion.trim()}`);
  if (parseMoney(guardado.coseguro) > 0) datos.push(`el coseguro de ${formatMoney(parseMoney(guardado.coseguro))}`);
  if (guardado.manual) datos.push("los importes cargados a mano");
  const partes: string[] = [];
  if (datos.length > 0) {
    partes.push(`Si guardás en IOSCOR se pierden: ${datos.join(" · ")}. Para conservarlos, volvé sin guardar.`);
  }
  if (ayudantes.length > 0) {
    partes.push(`Se mantiene el equipo (${equipo}): quitá lo que no corresponda.`);
  }
  return partes.length > 0 ? partes.join(" ") : null;
}
