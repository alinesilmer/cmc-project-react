import { User } from "lucide-react";
import styles from "../DoctorProfilePage.module.scss";
import { ETIQUETA_ESTADO_CUENTA } from "../api";
import Copiable from "./Copiable";
import { fmt, fmtDate, getFechaIngreso, soloDigitos } from "./legajo.helpers";
import type { SeccionProps } from "./SeccionProps";

/** `estado_cuenta_at` viene en UTC sin zona: se le agrega para mostrar el día local. */
const fechaDeBaja = (s?: string | null) =>
  s && !/(Z|[+-]\d\d:?\d\d)$/i.test(s) ? `${s}Z` : s;

export default function SeccionPersonales({ data, readOnly, isEditing, campos, reportar, tituloSeccion, seccionAbierta }: SeccionProps) {
  const { RText, RSexo, RDate, RCheck, RMotivoBaja } = campos;
  // Fallecido y baja son datos del Colegio: el médico en «Mi perfil» no los ve.
  const verBaja = !readOnly || isEditing;
  return (
    <>
            {tituloSeccion("personales", User, "Datos personales")}
            <div
              className={`${styles.infoGrid} ${
                seccionAbierta("personales") ? "" : styles.mpCerrada
              }`}
            >
              <div>
                <span className={styles.label}>
                  Nombre (registro)
                </span>
                {isEditing ? (
                  RText("name")
                ) : (
                  <Copiable label="Nombre (registro)" value={data.name} enabled={!readOnly}>
                    {fmt(data.name)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Nombre</span>
                {isEditing ? (
                  RText("nombre_")
                ) : (
                  <Copiable label="Nombre" value={data.nombre_} enabled={!readOnly}>
                    {fmt(data.nombre_)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Apellido</span>
                {isEditing ? (
                  RText("apellido")
                ) : (
                  <Copiable label="Apellido" value={data.apellido} enabled={!readOnly}>
                    {fmt(data.apellido)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Sexo</span>
                {isEditing ? (
                  RSexo("sexo")
                ) : (
                  <Copiable label="Sexo" value={data.sexo} enabled={!readOnly}>
                    {fmt(data.sexo)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Documento</span>
                {isEditing ? (
                  RText("documento")
                ) : (
                  <Copiable label="Documento" value={data.documento} enabled={!readOnly}>
                    {fmt(data.documento)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>CUIT</span>
                {isEditing ? (
                  RText("cuit")
                ) : (
                  <Copiable label="CUIT" value={data.cuit} copy={soloDigitos(data.cuit)} enabled={!readOnly}>
                    {fmt(data.cuit)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>
                  Fecha de nacimiento
                </span>
                {isEditing ? (
                  RDate("fecha_nac")
                ) : (
                  <Copiable label="Fecha de nacimiento" value={data.fecha_nac && fmtDate(data.fecha_nac)} enabled={!readOnly}>
                    {fmtDate(data.fecha_nac)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Estado</span>
                <Copiable label="Estado" value={data.estado_cuenta && ETIQUETA_ESTADO_CUENTA[data.estado_cuenta]} enabled={!readOnly}>
                  {data.estado_cuenta ? ETIQUETA_ESTADO_CUENTA[data.estado_cuenta] : "—"}
                </Copiable>
              </div>
              {verBaja && (
              <>
              <div>
                <span className={styles.label}>Fallecido</span>
                {isEditing ? (
                  RCheck("fallecido", "Sí")
                ) : (
                  <Copiable label="Fallecido" value={data.fallecido ? "Sí" : "No"} enabled={!readOnly}>
                    {data.fallecido ? "Sí" : "No"}
                  </Copiable>
                )}
              </div>
              {data.estado_cuenta === "baja" && (
                <>
                  <div>
                    <span className={styles.label}>Fecha de baja</span>
                    <Copiable label="Fecha de baja" value={data.estado_cuenta_at && fmtDate(fechaDeBaja(data.estado_cuenta_at))} enabled={!readOnly}>
                      {fmtDate(fechaDeBaja(data.estado_cuenta_at))}
                    </Copiable>
                  </div>
                  <div>
                    <span className={styles.label}>Motivo de Baja</span>
                    {isEditing ? (
                      RMotivoBaja()
                    ) : (
                      <Copiable label="Motivo de baja" value={data.motivo_baja} enabled={!readOnly}>
                        {fmt(data.motivo_baja)}
                      </Copiable>
                    )}
                  </div>
                </>
              )}
              </>
              )}

              <div>
                <span className={styles.label}>Provincia</span>
                {isEditing ? (
                  RText("provincia")
                ) : (
                  <Copiable label="Provincia" value={data.provincia} enabled={!readOnly}>
                    {fmt(data.provincia)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Localidad</span>
                {isEditing ? (
                  RText("localidad")
                ) : (
                  <Copiable label="Localidad" value={data.localidad} enabled={!readOnly}>
                    {fmt(data.localidad)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>Código postal</span>
                {isEditing ? (
                  RText("codigo_postal")
                ) : (
                  <Copiable label="Código postal" value={data.codigo_postal} enabled={!readOnly}>
                    {fmt(data.codigo_postal)}
                  </Copiable>
                )}
              </div>

              <div>
                <span className={styles.label}>
                  Domicilio particular
                  {reportar("domicilio", "Domicilio particular", data.domicilio_particular)}
                </span>
                {isEditing ? (
                  RText("domicilio_particular")
                ) : (
                  <Copiable label="Domicilio" value={data.domicilio_particular} enabled={!readOnly}>
                    {fmt(data.domicilio_particular)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>
                  Tel. particular
                  {reportar("telefono", "Tel. particular", data.tele_particular)}
                </span>
                {isEditing ? (
                  RText("tele_particular")
                ) : (
                  <Copiable label="Teléfono" value={data.tele_particular} enabled={!readOnly}>
                    {fmt(data.tele_particular)}
                  </Copiable>
                )}
              </div>
              <div>
                <span className={styles.label}>
                  Celular particular
                  {reportar("telefono", "Celular particular", data.celular_particular)}
                </span>
                {isEditing ? (
                  RText("celular_particular")
                ) : (
                  <Copiable label="Celular" value={data.celular_particular} enabled={!readOnly}>
                    {fmt(data.celular_particular)}
                  </Copiable>
                )}
              </div>

              <div>
                <span className={styles.label}>
                  E-mail particular
                  {reportar("email", "E-mail particular", data.mail_particular)}
                </span>
                {isEditing ? (
                  RText("mail_particular")
                ) : (
                  <Copiable label="E-mail" value={data.mail_particular} enabled={!readOnly}>
                    <a
                      className={styles.link}
                      href={
                        data.mail_particular
                          ? `mailto:${data.mail_particular}`
                          : undefined
                      }
                    >
                      {fmt(data.mail_particular)}
                    </a>
                  </Copiable>
                )}
              </div>

              <div>
                <span className={styles.label}>
                  Fecha de Ingreso
                </span>
                {isEditing ? (
                  RDate("fecha_ingreso")
                ) : (
                  <Copiable label="Fecha de ingreso" value={getFechaIngreso(data) && fmtDate(getFechaIngreso(data))} enabled={!readOnly}>
                    {fmtDate(getFechaIngreso(data))}
                  </Copiable>
                )}
              </div>
            </div>
    </>
  );
}
