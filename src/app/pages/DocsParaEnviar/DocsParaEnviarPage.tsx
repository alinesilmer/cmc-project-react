import { useState } from "react";
import { Building2, Send, Users } from "lucide-react";

import Franja from "@/app/components/layout/Franja/Franja";
import AppSearchSelect from "@/app/components/ui/AppSearchSelect/AppSearchSelect";
import Aviso from "@/app/components/ui/Aviso/Aviso";
import BotonDescarga from "@/app/components/ui/BotonDescarga/BotonDescarga";
import Caja, { Cajas } from "@/app/components/ui/Caja/Caja";
import Cargando from "@/app/components/ui/Cargando/Cargando";
import Paginador from "@/app/components/ui/Paginador/Paginador";
import Tabla from "@/app/components/ui/Tabla/Tabla";
import Vacio from "@/app/components/ui/Vacio/Vacio";
import { useAppSnackbar } from "@/app/hooks/useAppSnackbar";
import { hoyISO } from "@/app/shared/lib/fechas";
import { saveAs } from "@/app/shared/lib/fileSaver";

import { armarExcel } from "./documentoExcel";
import { armarPdf } from "./documentoPdf";
import { CLAUSULA, CLAUSULA_TITULO, COLUMNAS, CONSULTAS } from "./textos";
import { useDocsParaEnviar } from "./useDocsParaEnviar";
import s from "./DocsParaEnviar.module.scss";

const POR_PAGINA = 25;

/** Listados para entregar a terceros: médicos activos de una obra social que facturan, con la cláusula de uso. */
export default function DocsParaEnviarPage() {
  const d = useDocsParaEnviar();
  const avisar = useAppSnackbar();
  const [pagina, setPagina] = useState(1);
  const medicos = d.medicos ?? [];
  const totalPaginas = Math.max(1, Math.ceil(medicos.length / POR_PAGINA));

  const descargar = async (armar: typeof armarPdf, extension: "pdf" | "xlsx") => {
    try {
      const blob = await armar({ obraSocial: d.obraSocial, medicos });
      await saveAs(blob, `Medicos ${d.obraSocial.replace(/[\\/:*?"<>|]/g, "-")} ${hoyISO()}.${extension}`);
    } catch {
      avisar("No se pudo generar el archivo.", "error");
    }
  };

  return (
    <div className={s.container}>
      <Franja titulo="Docs para enviar" icono={Send} />

      <Cajas>
        <Caja titulo="Obra social">
          <div className={s.selector}>
            <AppSearchSelect
              options={d.obras.map((o) => ({ id: o.NRO_OBRA_SOCIAL, label: `${o.NRO_OBRA_SOCIAL} · ${o.NOMBRE}` }))}
              value={d.nro}
              loading={d.cargandoObras}
              onChange={(id) => { d.setNro(id == null ? null : Number(id)); setPagina(1); }}
            />
          </div>
        </Caja>
        <Caja titulo="Descargas">
          <div className={s.descargas}>
            <BotonDescarga formato="pdf" disabled={!medicos.length} onClick={() => descargar(armarPdf, "pdf")} />
            <BotonDescarga formato="excel" disabled={!medicos.length} onClick={() => descargar(armarExcel, "xlsx")} />
          </div>
        </Caja>
      </Cajas>

      <section className={s.clausula}>
        <p>
          <b>{CLAUSULA_TITULO}</b> {CLAUSULA}
        </p>
        <p>
          <b>{CONSULTAS}</b>
        </p>
      </section>

      {d.error && <Aviso>{d.error}</Aviso>}
      {d.nro === null && <Vacio icono={Building2}>Elegí una obra social</Vacio>}
      {d.cargando && <Cargando tono="marca" size={28} aria-label="Cargando" />}
      {d.medicos && medicos.length === 0 && <Vacio icono={Users}>Ningún médico activo que facture</Vacio>}

      {medicos.length > 0 && (
        <div>
          <p className={s.cuenta}>
            {medicos.length} médicos activos que facturaron en los últimos 12 meses
          </p>
          <div className={s.tabla}>
            <Tabla>
              <thead>
                <tr>
                  {COLUMNAS.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {medicos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((m, i) => (
                  <tr key={`${m.nombre}-${i}`}>
                    <td>{m.nombre}</td>
                    <td>{m.direccion}</td>
                    <td>{m.telefono}</td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          </div>
          <Paginador pagina={pagina} totalPaginas={totalPaginas} onCambiar={setPagina} />
        </div>
      )}
    </div>
  );
}
