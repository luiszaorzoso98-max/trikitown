// Categorías propias de un grupo (SPEC 3.3 y 4): las que alguien escribe a mano, como "Gasolina".
// Cálculo puro: no sabe nada de red ni de pantallas.

/** Cuántas se pueden crear por grupo. */
export const MAX_PROPIAS = 5;
/** Largo máximo del nombre. */
export const LARGO_PROPIA = 24;
/** Cuántas se aceptan al leer un grupo: dos móviles pueden crear a la vez y pasar de 5; no se pierden. */
const MAX_LEIDAS = 10;
/** Colores de la paleta de avatares (`--av-N`), en el orden en que se reparten. */
const COLORES = [5, 1, 3, 6, 4, 2, 7];

const ID = /^p-[a-z0-9]{4,16}$/;
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** El nombre como se guarda: sin espacios de más y como mucho 24 caracteres. */
export const nombrePropio = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, LARGO_PROPIA);

/** Clave para comparar nombres sin mayúsculas ni tildes. */
export const claveNombre = (s) => nombrePropio(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** ¿Es un id de categoría propia? */
export const esIdPropio = (x) => typeof x === 'string' && ID.test(x);

/**
 * Las categorías propias de un grupo en su forma: { id, n, c }. Quita las mal formadas y los ids repetidos.
 * @param {any} lista
 * @returns {{ id: string, n: string, c: number }[]}
 */
export function propiasValidas(lista) {
  if (!Array.isArray(lista)) return [];
  const vistos = new Set();
  const out = [];
  for (const p of lista) {
    if (!esObjeto(p) || !esIdPropio(p.id) || vistos.has(p.id)) continue;
    const n = nombrePropio(p.n);
    if (!n) continue;
    vistos.add(p.id);
    out.push({ id: p.id, n, c: Number.isInteger(p.c) && p.c >= 1 && p.c <= 7 ? p.c : COLORES[0] });
    if (out.length === MAX_LEIDAS) break;
  }
  return out;
}

/** Las de los dos lados, sin repetir id; primero las de la base de datos. */
export const fusionaPropias = (remotas, locales) => propiasValidas([...(remotas ?? []), ...(locales ?? [])]);

/**
 * Busca una categoría propia por su nombre o la añade.
 * @param {{ id: string, n: string, c: number }[]} propias las del grupo
 * @param {string} nombre lo que se ha escrito
 * @param {string} idNuevo id para la nueva si hace falta (p-xxxx)
 * @param {{ id: string, n: string }[]} [fijas] las categorías de siempre: si el nombre es una de ellas, se elige esa
 * @returns {{ id: string, propias: { id: string, n: string, c: number }[], nueva: boolean } | { error: 'vacio' | 'lleno' }}
 */
export function buscaOAnade(propias, nombre, idNuevo, fijas = []) {
  const n = nombrePropio(nombre);
  if (!n) return { error: 'vacio' };
  const clave = claveNombre(n);
  const hay = [...fijas, ...propias].find((p) => claveNombre(p.n) === clave);
  if (hay) return { id: hay.id, propias, nueva: false };
  if (propias.length >= MAX_PROPIAS) return { error: 'lleno' };
  const usados = new Set(propias.map((p) => p.c));
  const c = COLORES.find((x) => !usados.has(x)) ?? COLORES[propias.length % COLORES.length];
  return { id: idNuevo, propias: [...propias, { id: idNuevo, n, c }], nueva: true };
}

/** Para la lista de chips: sin dos con el mismo nombre (si dos móviles crearon la misma a la vez, se enseña la primera). */
export function propiasParaElegir(propias) {
  const vistas = new Set();
  return propias.filter((p) => {
    const k = claveNombre(p.n);
    return !vistas.has(k) && vistas.add(k);
  });
}
