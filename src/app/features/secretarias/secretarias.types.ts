export type Secretaria = {
  id: number;
  /** Con lo que entra; ella no tiene número de socio. */
  usuario: string;
  nombre: string;
  dni: string | null;
  activa: boolean;
  /** Todavía no entró: sigue con la contraseña provisoria. */
  debe_cambiar_password: boolean;
  /** Scopes que el médico le delegó. */
  permisos: string[];
};

export type PermisoDelegable = {
  codigo: string;
  descripcion: string;
  /** El médico lo tiene: sólo se puede delegar lo que uno tiene. */
  otorgable: boolean;
};

export type SecretariasMedico = {
  secretarias: Secretaria[];
  permisos_disponibles: PermisoDelegable[];
  maximo: number;
};

export type SecretariaNueva = {
  /** Sólo el personal del Colegio; el médico crea siempre las suyas. */
  medico_id?: number;
  nombre: string;
  /** Opcional: 7 u 8 dígitos. */
  dni?: string;
  permisos: string[];
};

export type SecretariaCambio = {
  nombre?: string;
  permisos?: string[];
};

/** Alta o renovación: la contraseña sale una sola vez. */
export type SecretariaConClave = {
  secretaria: Secretaria;
  password_provisoria: string;
  /** UTC, con zona. */
  vence: string;
  horas_vigencia: number;
};
