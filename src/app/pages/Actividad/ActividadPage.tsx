import { useState } from "react";
import { History } from "lucide-react";

import Franja, { Solapa } from "@/app/components/layout/Franja/Franja";
import Aviso from "@/app/components/ui/Aviso/Aviso";
import { usePermisos } from "@/app/auth/usePermisos";

import Filtros from "./components/Filtros";
import Movimientos from "./components/Movimientos";
import PersonalColegio from "./components/PersonalColegio";
import { useActividad } from "./useActividad";
import s from "./Actividad.module.scss";

type Solapas = "movimientos" | "personal";

/** Registro de actividad del personal del Colegio, con los datos que ya guarda facturación. */
export default function ActividadPage() {
  const { can } = usePermisos();
  const puedeVer = can("facturacion:registro");
  const [solapa, setSolapa] = useState<Solapas>("movimientos");
  const a = useActividad(puedeVer);

  return (
    <div className={s.container}>
      <Franja titulo="Actividad" icono={History}>
        <Solapa activa={solapa === "movimientos"} onClick={() => setSolapa("movimientos")}>
          Movimientos
        </Solapa>
        <Solapa activa={solapa === "personal"} onClick={() => setSolapa("personal")} cuenta={a.personas.length}>
          Personal de Colegio
        </Solapa>
      </Franja>

      {!puedeVer ? (
        <Aviso>Tu usuario no tiene permiso para ver el registro de facturación.</Aviso>
      ) : (
        <>
          <Filtros filtros={a.filtros} conTipo={solapa === "movimientos"} onChange={a.cambiar} />
          {a.error && <Aviso>{a.error}</Aviso>}
          {solapa === "movimientos" ? (
            <Movimientos
              key={a.version}
              traidos={a.movimientos.length}
              visibles={a.visibles}
              personas={a.personas}
              cargando={a.cargandoMovimientos}
            />
          ) : (
            <PersonalColegio key={a.version} personas={a.personas} movimientos={a.delPersonal} cargando={a.cargandoPersonas} />
          )}
        </>
      )}
    </div>
  );
}
