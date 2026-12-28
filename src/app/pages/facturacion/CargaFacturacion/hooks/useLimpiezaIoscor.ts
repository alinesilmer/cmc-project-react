import { useEffect } from "react";
import type { useCargaContextoCtx } from "../useCargaContexto";
import type { useCargaPreciosCtx } from "../useCargaPrecios";

/** En IOSCOR no se cargan clínica, autorización, coseguro, ayudantes ni importes a mano: lo que haya
 *  quedado en esos campos (otra O.S., «Mantener», «Replicar») se descarta. No corre al editar una
 *  prestación que ya era de IOSCOR (`conservaGuardado`). */
export function useLimpiezaIoscor(previo: useCargaContextoCtx & useCargaPreciosCtx) {
  const { isEdit, esIoscor, conservaGuardado, precio, payeeEsOrganizacion, codClinica, setCodClinica, clinicaPreset, setClinicaPreset, setClinicaResetKey, autorizacion, setAutorizacion, coseguro, setCoseguro, tipoCalculo, setTipoCalculo, tipoPrestador, setHonorarios, setGastos, setMontoAyudante, ayudantes, setAyudantes, pediatra, setPediatra } = previo;

  useEffect(() => {
    if (!esIoscor || conservaGuardado) return;
    const habiaClinica = codClinica != null || !!clinicaPreset;
    if (habiaClinica) {
      setCodClinica(null);
      setClinicaPreset(null);
      setClinicaResetKey((k) => k + 1);
    }
    if (autorizacion) setAutorizacion("");
    if (coseguro !== "0") setCoseguro("0");

    // Un código «por presupuesto» sólo se puede cargar con el importe a mano: ése queda en Manual.
    const eraManual = tipoCalculo === "M" && !precio?.por_presupuesto;
    if (eraManual) setTipoCalculo("A");
    // Los importes se vuelven a tomar del código: los manuales se descartan y, sin clínica, los gastos vuelven.
    if (eraManual || (habiaClinica && tipoCalculo === "A" && precio)) {
      if (tipoPrestador === "ayudante") {
        setMontoAyudante(precio?.ayudante ?? "0");
      } else {
        setHonorarios(precio?.honorarios ?? "0");
        setGastos(payeeEsOrganizacion ? "0" : (precio?.gastos ?? "0"));
      }
    }

    // Al editar, los ayudantes ya guardados son filas propias: sacarlos los anularía.
    const quedan = isEdit ? ayudantes.filter((a) => a.prestacionId != null) : [];
    if (quedan.length !== ayudantes.length || quedan.some((a) => a.tipoCalculo !== "A" || a.autorizacion)) {
      setAyudantes(quedan.map((a) => ({ ...a, tipoCalculo: "A", autorizacion: "" })));
    }
    if (pediatra && (pediatra.tipoCalculo !== "A" || pediatra.autorizacion)) {
      setPediatra({ ...pediatra, tipoCalculo: "A", autorizacion: "" });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- los setters vienen de otra parte del hook: son estables
  }, [esIoscor, conservaGuardado, precio, codClinica, clinicaPreset, autorizacion, coseguro, tipoCalculo, ayudantes, pediatra]);
}
