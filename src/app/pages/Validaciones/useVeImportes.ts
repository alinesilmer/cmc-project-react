import { useAuth } from "@/app/auth/useAuth";
import { usePermisos } from "@/app/auth/usePermisos";
import { isSecretaria } from "@/app/auth/roles";

/** Los importes de lo cargado son lo que factura el médico: su secretaria los ve sólo si se lo delegó. */
export function useVeImportes(): boolean {
  const { user } = useAuth();
  const { can } = usePermisos();
  return !isSecretaria(user) || can("facturacion:leer_propio");
}
