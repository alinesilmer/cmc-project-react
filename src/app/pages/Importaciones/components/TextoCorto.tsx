import { useEffect, useRef, useState } from "react";

import BotonPlano from "@/app/components/ui/BotonPlano/BotonPlano";
import s from "./panel.module.scss";

/** Texto largo en pocos renglones; si no entra, «Ver más» lo despliega. */
export default function TextoCorto({ children }: { children: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [desborda, setDesborda] = useState(false);

  // Sólo se mide recortado: abierto, el texto siempre "entra".
  useEffect(() => {
    const el = ref.current;
    if (!el || abierto) return;
    const medir = () => setDesborda(el.scrollHeight > el.clientHeight + 1);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [children, abierto]);

  return (
    <>
      <div ref={ref} className={abierto ? s.textoAbierto : s.textoCorto}>
        {children}
      </div>
      {(desborda || abierto) && (
        <BotonPlano type="button" className={s.verMas} onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
          {abierto ? "Ver menos" : "Ver más"}
        </BotonPlano>
      )}
    </>
  );
}
