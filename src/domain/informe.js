// Informe de cierre del Triki (SPEC 3.14). Cálculo puro: sin red ni interfaz, con pruebas en tests/informe.test.mjs.
// Todo en céntimos enteros. Los empates los gana quien va antes en el orden de miembros, para que el informe no cambie solo.
import { partes } from './saldos.js';
import { formato } from './dinero.js';

/**
 * @typedef {{ concepto: string, importe: number, pagador: string, participantes: string[], fecha: string, cat: string }} GastoInforme
 * `cat`: la categoría ya resuelta (las de "IA automática" llegan con la que asignó la IA).
 */

/** La clave con el valor más alto; en empate, la primera del orden. */
const mayor = (orden, valor) => orden.reduce((a, id) => (valor(id) > valor(a) ? id : a), orden[0]);
const menor = (orden, valor) => orden.reduce((a, id) => (valor(id) < valor(a) ? id : a), orden[0]);

/**
 * Las cifras del informe, o null si no hay gastos.
 * @param {{ miembros: { id: string }[], gastos: GastoInforme[] }} d gastos vivos (sin los eliminados)
 */
export function informe({ miembros, gastos }) {
  if (!gastos.length || !miembros.length) return null;
  const orden = miembros.map((m) => m.id);
  const pagado = Object.fromEntries(orden.map((id) => [id, 0]));
  const veces = Object.fromEntries(orden.map((id) => [id, 0]));
  const disfrute = Object.fromEntries(orden.map((id) => [id, 0]));
  const porCat = new Map();
  const porDia = new Map();
  /** Cuántas veces pagó cada persona cada categoría: "persona|cat" → veces. */
  const pagoCat = new Map();
  let total = 0;
  let estrella = gastos[0];

  for (const x of gastos) {
    total += x.importe;
    if (x.pagador in pagado) {
      pagado[x.pagador] += x.importe;
      veces[x.pagador] += 1;
      const k = `${x.pagador}|${x.cat}`;
      pagoCat.set(k, (pagoCat.get(k) ?? 0) + 1);
    }
    for (const [id, c] of Object.entries(partes(x.importe, x.participantes, orden))) if (id in disfrute) disfrute[id] += c;
    porCat.set(x.cat, (porCat.get(x.cat) ?? 0) + x.importe);
    porDia.set(x.fecha, (porDia.get(x.fecha) ?? 0) + x.importe);
    if (x.importe > estrella.importe) estrella = x;
  }

  const fechas = [...porDia.keys()].sort();
  const categorias = [...porCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat, t]) => ({ cat, total: t, pct: Math.round((t * 100) / total) }));
  const diaTop = fechas.reduce((a, f) => (porDia.get(f) > porDia.get(a) ? f : a), fechas[0]);

  const banco = mayor(orden, (id) => pagado[id]);
  // La cartera: quien menos ha pagado, sin contar a quien ya es el banco (en un grupo de uno no hay cartera).
  const resto = orden.filter((id) => id !== banco);
  const cartera = resto.length ? menor(resto, (id) => pagado[id]) : null;

  // El fan: quien más veces pagó una misma categoría, con al menos 2 veces.
  let fan = null;
  for (const id of orden) {
    for (const [k, v] of pagoCat) {
      const [quien, cat] = k.split('|');
      if (quien === id && v >= 2 && (!fan || v > fan.veces)) fan = { id, cat, veces: v };
    }
  }

  const disfruta = mayor(orden, (id) => disfrute[id]);
  return {
    total,
    gastos: gastos.length,
    personas: orden.length,
    desde: fechas[0],
    hasta: fechas.at(-1),
    porPersona: Math.round(total / orden.length),
    categorias,
    banco: { id: banco, total: pagado[banco], veces: veces[banco] },
    cartera: cartera && { id: cartera, total: pagado[cartera], veces: veces[cartera] },
    estrella: { concepto: estrella.concepto, importe: estrella.importe, pagador: estrella.pagador },
    diaTop: { fecha: diaTop, total: porDia.get(diaTop) },
    fan,
    disfruta: { id: disfruta, total: disfrute[disfruta] },
  };
}

/** Variantes de cada dato con gracia. Huecos entre llaves. */
export const FRASES = {
  estrella: [
    '🏆 Gasto estrella: «{concepto}», {importe}. Invitó la tarjeta de {quien}.',
    '🏆 El gasto más gordo: «{concepto}», {importe}. {quien} aún se acuerda.',
    '🏆 «{concepto}» se llevó el oro: {importe}, cortesía de {quien}.',
  ],
  dia: [
    '🔥 El día que ardieron las tarjetas: {dia}, {importe}.',
    '📅 El {dia} fue el día más caro: {importe}. Nadie miró los precios.',
    '💸 Récord del viaje: {importe} en un solo día, el {dia}.',
  ],
  fan: [
    '🎯 {quien} es fan de {cat}: pagó {veces} veces.',
    '🎯 Si hay {cat}, paga {quien}. Van {veces} veces.',
    '🎯 {quien}, patrocinio oficial de {cat} ({veces} veces).',
  ],
  disfruta: [
    '😋 Quien más ha disfrutado: {quien}, {importe} en su parte.',
    '😋 {quien} le ha sacado más jugo al viaje: {importe} de disfrute.',
    '😋 Premio a quien más ha vivido el viaje: {quien}, {importe}.',
  ],
};

const rellena = (frase, huecos) => frase.replace(/\{(\w+)\}/g, (_, k) => huecos[k]);
const elige = (lista, i) => lista[((Math.trunc(i) % lista.length) + lista.length) % lista.length];
const minuscula = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Los datos divertidos ya escritos. Cada valor de `i` da otra combinación de frases.
 * @param {NonNullable<ReturnType<typeof informe>>} inf
 * @param {{ nombre: (id: string) => string, categoria: (cat: string) => string, dia: (fecha: string) => string }} t
 * @param {number} i
 */
export function datosDivertidos(inf, t, i = 0) {
  const lineas = [
    rellena(elige(FRASES.estrella, i), { concepto: inf.estrella.concepto, importe: formato(inf.estrella.importe), quien: t.nombre(inf.estrella.pagador) }),
    rellena(elige(FRASES.dia, i + 1), { dia: minuscula(t.dia(inf.diaTop.fecha)), importe: formato(inf.diaTop.total) }),
  ];
  if (inf.fan) lineas.push(rellena(elige(FRASES.fan, i + 2), { quien: t.nombre(inf.fan.id), cat: minuscula(t.categoria(inf.fan.cat)), veces: inf.fan.veces }));
  lineas.push(rellena(elige(FRASES.disfruta, i), { quien: t.nombre(inf.disfruta.id), importe: formato(inf.disfruta.total) }));
  return lineas;
}

/** Debajo de "La cartera se quedó en el hotel": nunca pagó o pagó poco. */
export function textoCartera(c) {
  if (!c.total) return 'No ha sacado la tarjeta en todo el viaje';
  return `Solo sacó la tarjeta ${c.veces === 1 ? 'una vez' : `${c.veces} veces`}: ${formato(c.total)}`;
}
