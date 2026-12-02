/** Una fila del listado que se manda a la obra social o empresa: sólo estos tres datos salen. */
export interface MedicoListado {
  nombre: string;
  direccion: string;
  telefono: string;
}

export interface DocumentoListado {
  obraSocial: string;
  medicos: MedicoListado[];
}
