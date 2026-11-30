// Lo que comparten las pantallas de esta carpeta: una sola copia de cada cosa.

export const ESTADO_URL = (id: number) => `/api/lotes/snaps/${id}/estado`;

export const DELETE_LOTE_URL = (id: number) => `/api/lotes/snaps/${id}`;

export const PERIODOS_DISP_URL = (id: number) =>
  `/api/periodos/disponibles?obra_social_id=${id}`;

/** Años de los selectores, de menor a mayor como Mes y Estado: `atras` años antes del actual y `adelante` después. */
export const aniosParaSelector = (atras: number, adelante = 0): number[] => {
  const actual = new Date().getFullYear();
  return Array.from({ length: atras + adelante + 1 }, (_, i) => actual - atras + i);
};
