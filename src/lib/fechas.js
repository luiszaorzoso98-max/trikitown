// Fechas en español, sin librerías. Los días se guardan como 'AAAA-MM-DD' en hora local.

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dos = (n) => String(n).padStart(2, '0');

/** 'AAAA-MM-DD' → fecha local (sin el salto de día que da `new Date('AAAA-MM-DD')`). */
const deDia = (iso) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
};

/** El día de hoy como 'AAAA-MM-DD'. */
export function hoy(f = new Date()) {
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

/** "Jueves 12 nov" */
export function diaLargo(iso) {
  const f = deDia(iso);
  return `${DIAS[f.getDay()]} ${f.getDate()} ${MESES[f.getMonth()]}`;
}

/** "Jue 12" */
export function diaCorto(iso) {
  const f = deDia(iso);
  return `${DIAS[f.getDay()].slice(0, 3)} ${f.getDate()}`;
}

/** "J 12": inicial y número, para el eje de la gráfica. Miércoles es X, como en los calendarios. */
export function diaMini(iso) {
  const f = deDia(iso);
  return `${'DLMXJVS'[f.getDay()]} ${f.getDate()}`;
}

/** "12 - 16 nov", "30 nov - 2 dic" o "12 nov" */
export function rango(desde, hasta) {
  const a = deDia(desde);
  const b = deDia(hasta);
  if (desde === hasta) return `${a.getDate()} ${MESES[a.getMonth()]}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()} - ${b.getDate()} ${MESES[b.getMonth()]}`;
  return `${a.getDate()} ${MESES[a.getMonth()]} - ${b.getDate()} ${MESES[b.getMonth()]}`;
}

/** Momento de una entrada del historial: "Ahora mismo" o "Lun 16 nov · 09:12". */
export function momento(iso, ahora = Date.now()) {
  const f = new Date(iso);
  const hace = ahora - f.getTime();
  if (hace >= 0 && hace < 60000) return 'Ahora mismo';
  return `${DIAS[f.getDay()].slice(0, 3)} ${f.getDate()} ${MESES[f.getMonth()]} · ${dos(f.getHours())}:${dos(f.getMinutes())}`;
}
