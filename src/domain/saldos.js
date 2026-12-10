// Saldos de un grupo. Cálculo puro en céntimos enteros: sin interfaz, sin red, sin fechas.
// Reglas en docs/SPEC.md, sección 5.

/**
 * @typedef {{ importe: number, pagador: string, participantes: string[], eliminado?: boolean }} Gasto
 * @typedef {{ de: string, a: string, importe: number }} Pago
 */

/**
 * @typedef {Record<string, number>} Fijos importes escritos a mano, en céntimos, por persona
 * @typedef {{ importe: number, pagador: string, participantes: string[], fijos?: Fijos|null, eliminado?: boolean }} GastoFijos
 */

/** Ordena los participantes (sin repetidos) por el orden fijo del grupo; los que no están en `orden` van detrás. */
function enOrden(participantes, orden) {
  const unicos = [...new Set(participantes)];
  const pos = (id) => {
    const i = orden.indexOf(id);
    return i < 0 ? orden.length + unicos.indexOf(id) : i;
  };
  return unicos.sort((a, b) => pos(a) - pos(b));
}

/** Reparto a partes iguales de una fila ya ordenada: los céntimos que sobran, a los primeros. */
function iguales(importe, fila) {
  const n = fila.length;
  if (!n) return {};
  const base = Math.floor(importe / n);
  const sobran = importe - base * n;
  return Object.fromEntries(fila.map((id, i) => [id, base + (i < sobran ? 1 : 0)]));
}

/**
 * Cómo queda un reparto con importes a mano (SPEC 3.3 y 5, regla 2b).
 * Solo cuentan los fijos de personas del reparto con un número entero de céntimos, 0 o más.
 * `error`: 'pasa' si los fijos suman más que el importe; 'cuadra' si todos tienen fijo y no suman el importe.
 * `diferencia`: cuánto se pasan o cuánto falta (positivo). `cada`: lo que toca a cada persona sin fijo (sin los céntimos sobrantes).
 * @param {number} importe céntimos
 * @param {string[]} participantes
 * @param {Fijos|null|undefined} fijos
 */
export function cuadre(importe, participantes, fijos) {
  const unicos = [...new Set(participantes)];
  /** @type {Fijos} */
  const f = {};
  for (const id of unicos) {
    const c = fijos?.[id];
    if (Number.isInteger(c) && c >= 0) f[id] = c;
  }
  const libres = unicos.filter((id) => !(id in f));
  const resto = importe - Object.values(f).reduce((a, c) => a + c, 0);
  const error = resto < 0 ? 'pasa' : !libres.length && resto !== 0 ? 'cuadra' : null;
  return { fijos: f, libres, resto, error, diferencia: Math.abs(resto), cada: libres.length && resto >= 0 ? Math.floor(resto / libres.length) : null };
}

/**
 * Los fijos que valen para este importe y estas personas, o null si no hay ninguno o no cuadran.
 * Es lo que se guarda en el gasto.
 */
export function fijosValidos(importe, participantes, fijos) {
  const c = cuadre(importe, participantes, fijos);
  return c.error || !Object.keys(c.fijos).length ? null : c.fijos;
}

/**
 * Reparte un importe. A partes iguales: los céntimos que sobran se dan de uno en uno
 * a los primeros participantes según `orden` (el orden fijo de los miembros del grupo).
 * Con `fijos`, cada uno de esos paga su importe y lo que falta se reparte igual entre los demás.
 * Si los fijos no cuadran se ignoran: el resultado siempre suma el importe.
 * @param {number} importe céntimos
 * @param {string[]} participantes
 * @param {string[]} [orden]
 * @param {Fijos|null} [fijos]
 * @returns {Record<string, number>}
 */
export function partes(importe, participantes, orden = participantes, fijos = null) {
  const fila = enOrden(participantes, orden);
  const f = fijos && fijosValidos(importe, fila, fijos);
  if (!f) return iguales(importe, fila);
  const c = cuadre(importe, fila, f);
  const resto = iguales(c.resto, c.libres);
  return Object.fromEntries(fila.map((id) => [id, id in f ? f[id] : resto[id]]));
}

/** El reparto de un gasto, con sus importes a mano si los tiene. */
export const partesDe = (gasto, orden) => partes(gasto.importe, gasto.participantes, orden, gasto.fijos);

/**
 * Lo que ha pagado cada uno, lo que le toca y su saldo (pagado − parte).
 * La suma de saldos es siempre cero.
 * @param {string[]} miembros ids en su orden fijo
 * @param {GastoFijos[]} gastos
 */
export function saldos(miembros, gastos) {
  const orden = [...miembros];
  const vivos = gastos.filter((g) => !g.eliminado);
  for (const g of vivos) for (const id of [g.pagador, ...g.participantes]) if (!orden.includes(id)) orden.push(id);

  const pagado = Object.fromEntries(orden.map((id) => [id, 0]));
  const parte = Object.fromEntries(orden.map((id) => [id, 0]));
  let total = 0;
  for (const g of vivos) {
    total += g.importe;
    pagado[g.pagador] += g.importe;
    for (const [id, c] of Object.entries(partesDe(g, orden))) parte[id] += c;
  }
  const saldo = Object.fromEntries(orden.map((id) => [id, pagado[id] - parte[id]]));
  return { orden, pagado, parte, saldo, total };
}

/**
 * Pagos mínimos: el mayor deudor paga al mayor acreedor el menor de los dos importes, y se repite.
 * A igualdad de importe manda el orden fijo de los miembros, para que el resultado no baile.
 * @param {Record<string, number>} saldo
 * @param {string[]} [orden]
 * @returns {Pago[]}
 */
export function pagosMinimos(saldo, orden = Object.keys(saldo)) {
  const pos = (id) => orden.indexOf(id);
  const mayor = (a, b) => b.v - a.v || pos(a.id) - pos(b.id);
  const deben = Object.entries(saldo).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const cobran = Object.entries(saldo).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  /** @type {Pago[]} */
  const pagos = [];
  while (deben.length && cobran.length) {
    deben.sort(mayor);
    cobran.sort(mayor);
    const importe = Math.min(deben[0].v, cobran[0].v);
    pagos.push({ de: deben[0].id, a: cobran[0].id, importe });
    deben[0].v -= importe;
    cobran[0].v -= importe;
    if (!deben[0].v) deben.shift();
    if (!cobran[0].v) cobran.shift();
  }
  return pagos;
}

/** Clave estable de un pago, para recordar cuáles están marcados como hechos. */
export const clavePago = (p) => `${p.de}>${p.a}:${p.importe}`;

/**
 * Lo que cambiaría si se acepta una revisión (SPEC 3.6): importe, personas y parte de cada una, antes y después.
 * Sacar a alguien solo cuenta si está en el reparto y no es la única persona.
 * Con importes a mano (SPEC 5, regla 2c): quien sale pierde su fijo, y si con el importe nuevo los fijos
 * ya no caben, el gasto vuelve a partes iguales (`sinFijos`).
 * `parte`: lo que toca a cada persona sin importe a mano (null si todas lo tienen).
 * @param {{ importe: number, participantes: string[], fijos?: Fijos|null, revision?: { importe?: number|null, quitar?: string|null } | null }} gasto
 */
export function propuesta(gasto) {
  const r = gasto.revision;
  const importe = r?.importe && r.importe !== gasto.importe ? r.importe : gasto.importe;
  const fuera = r?.quitar && gasto.participantes.length > 1 && gasto.participantes.includes(r.quitar) ? r.quitar : null;
  const despues = fuera ? gasto.participantes.filter((p) => p !== fuera) : gasto.participantes;
  const antes = fijosValidos(gasto.importe, gasto.participantes, gasto.fijos);
  const quedan = antes && Object.fromEntries(Object.entries(antes).filter(([id]) => id !== fuera));
  const fijos = quedan && fijosValidos(importe, despues, quedan);
  return {
    hay: importe !== gasto.importe || !!fuera,
    importe: [gasto.importe, importe],
    personas: [gasto.participantes.length, despues.length],
    fuera,
    fijos: [antes, fijos],
    sinFijos: !!antes && !fijos && !!quedan && Object.keys(quedan).length > 0,
    parte: [cuadre(gasto.importe, gasto.participantes, antes).cada, cuadre(importe, despues, fijos).cada],
  };
}

/** Lo que se guarda del gasto antes de editarlo, para poder compararlo y volver a él (SPEC 3.6). */
export const CAMPOS_EDICION = ['concepto', 'importe', 'pagador', 'participantes', 'fijos', 'categoria', 'ticket'];

/**
 * Antes y después de una edición en revisión (SPEC 3.6). Cada campo es [antes, después], o null si no cambió.
 * `personas`: cuántas hay en el reparto, con quién sale y quién entra. `parte`: lo que toca a cada persona
 * sin importe a mano (null si todas lo tienen). `hay`: si cambió algo.
 * @param {{ concepto: string, importe: number, pagador: string, participantes: string[], fijos?: Fijos|null, categoria: string }} antes
 * @param {{ concepto: string, importe: number, pagador: string, participantes: string[], fijos?: Fijos|null, categoria: string }} ahora
 */
export function comparaEdicion(antes, ahora) {
  const par = (a, b) => (a === b ? null : [a, b]);
  const fa = fijosValidos(antes.importe, antes.participantes, antes.fijos);
  const fb = fijosValidos(ahora.importe, ahora.participantes, ahora.fijos);
  const sale = antes.participantes.filter((p) => !ahora.participantes.includes(p));
  const entra = ahora.participantes.filter((p) => !antes.participantes.includes(p));
  const cada = [cuadre(antes.importe, antes.participantes, fa).cada, cuadre(ahora.importe, ahora.participantes, fb).cada];
  const reparto = JSON.stringify(fa ?? null) === JSON.stringify(fb ?? null) ? null : [fa, fb];
  const r = {
    concepto: par(antes.concepto, ahora.concepto),
    importe: par(antes.importe, ahora.importe),
    pagador: par(antes.pagador, ahora.pagador),
    personas: sale.length || entra.length ? { cuantas: [antes.participantes.length, ahora.participantes.length], sale, entra } : null,
    reparto,
    categoria: par(antes.categoria, ahora.categoria),
    ticket: par(antes.ticket ?? null, ahora.ticket ?? null),
    parte: par(cada[0], cada[1]),
  };
  return { ...r, hay: Object.values(r).some((v) => v !== null) };
}
