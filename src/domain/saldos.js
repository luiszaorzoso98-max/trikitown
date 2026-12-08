// Saldos de un grupo. Cálculo puro en céntimos enteros: sin interfaz, sin red, sin fechas.
// Reglas en docs/SPEC.md, sección 5.

/**
 * @typedef {{ importe: number, pagador: string, participantes: string[], eliminado?: boolean }} Gasto
 * @typedef {{ de: string, a: string, importe: number }} Pago
 */

/**
 * Reparte un importe a partes iguales. Los céntimos que sobran se dan de uno en uno
 * a los primeros participantes según `orden` (el orden fijo de los miembros del grupo).
 * @param {number} importe céntimos
 * @param {string[]} participantes
 * @param {string[]} [orden]
 * @returns {Record<string, number>}
 */
export function partes(importe, participantes, orden = participantes) {
  const unicos = [...new Set(participantes)];
  const pos = (id) => {
    const i = orden.indexOf(id);
    return i < 0 ? orden.length + unicos.indexOf(id) : i;
  };
  const fila = unicos.sort((a, b) => pos(a) - pos(b));
  const n = fila.length;
  if (!n) return {};
  const base = Math.floor(importe / n);
  const sobran = importe - base * n;
  return Object.fromEntries(fila.map((id, i) => [id, base + (i < sobran ? 1 : 0)]));
}

/**
 * Lo que ha pagado cada uno, lo que le toca y su saldo (pagado − parte).
 * La suma de saldos es siempre cero.
 * @param {string[]} miembros ids en su orden fijo
 * @param {Gasto[]} gastos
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
    for (const [id, c] of Object.entries(partes(g.importe, g.participantes, orden))) parte[id] += c;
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
 * @param {{ importe: number, participantes: string[], revision?: { importe?: number|null, quitar?: string|null } | null }} gasto
 */
export function propuesta(gasto) {
  const r = gasto.revision;
  const importe = r?.importe && r.importe !== gasto.importe ? r.importe : gasto.importe;
  const fuera = r?.quitar && gasto.participantes.length > 1 && gasto.participantes.includes(r.quitar) ? r.quitar : null;
  const despues = fuera ? gasto.participantes.filter((p) => p !== fuera) : gasto.participantes;
  return {
    hay: importe !== gasto.importe || !!fuera,
    importe: [gasto.importe, importe],
    personas: [gasto.participantes.length, despues.length],
    fuera,
    parte: [Math.floor(gasto.importe / gasto.participantes.length), Math.floor(importe / despues.length)],
  };
}
