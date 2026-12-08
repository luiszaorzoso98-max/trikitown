// Gasto por día (SPEC 3.8): la serie que dibuja la línea de Gráficas. Importes en céntimos.

const dos = (n) => String(n).padStart(2, '0');

/** El día siguiente a 'AAAA-MM-DD', sin depender de la zona horaria. */
function siguiente(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + 1));
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

/**
 * Un punto por día, del primero al último con gasto. Los días sin gasto valen 0.
 * Si hay más de `maximo` días, se queda con los últimos.
 * @param {{fecha: string, importe: number}[]} gastos
 * @param {number} [maximo]
 * @returns {{dias: {fecha: string, total: number}[], mayor: number, pico: number}}
 *   `mayor`: el total más alto; `pico`: la posición del primer día que lo alcanza (-1 sin gastos).
 */
export function serieDias(gastos, maximo = 60) {
  const porDia = new Map();
  for (const x of gastos) porDia.set(x.fecha, (porDia.get(x.fecha) ?? 0) + x.importe);
  const fechas = [...porDia.keys()].sort();
  if (!fechas.length) return { dias: [], mayor: 0, pico: -1 };
  let dias = [];
  for (let f = fechas[0]; f <= fechas.at(-1); f = siguiente(f)) dias.push({ fecha: f, total: porDia.get(f) ?? 0 });
  if (dias.length > maximo) dias = dias.slice(-maximo);
  const mayor = Math.max(...dias.map((d) => d.total));
  return { dias, mayor, pico: dias.findIndex((d) => d.total === mayor) };
}
