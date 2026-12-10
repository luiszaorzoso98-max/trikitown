// Fusión de dos copias del mismo grupo, para cuando dos dispositivos han escrito a la vez.
// Cálculo puro: no sabe nada de red ni de pantallas.

import { fusionaPropias } from './propias.js?v=0.7.23';

const fecha = (x) => x.modificado ?? x.creado ?? '';

/**
 * @param {object} local la copia de este dispositivo (lleva `yo`, quién soy en el grupo)
 * @param {object} remoto la copia que hay guardada en la base de datos
 * @returns {object} el grupo fusionado, sin campos propios del dispositivo
 *
 * - Nombre y código: los de la base de datos.
 * - Personas: las de los dos lados; la mía, como la tengo yo (por si cambié el avatar).
 * - Gastos: los de los dos lados; si un gasto está en ambos, gana el cambio más reciente.
 * - Historial: solo crece, así que se suman las entradas de los dos lados, por hora.
 * - Pagos marcados: los de los dos lados (el almacén descarta después los que ya no existan).
 * - Categorías propias: las de los dos lados, sin repetir.
 */
export function fusiona(local, remoto) {
  const { yo, ...mio } = local;
  const remotos = new Map(remoto.miembros.map((m) => [m.id, m]));
  const locales = new Map(mio.miembros.map((m) => [m.id, m]));
  const miembros = [...remoto.miembros.map((m) => (m.id === yo && locales.has(m.id) ? locales.get(m.id) : m)), ...mio.miembros.filter((m) => !remotos.has(m.id))];

  const gastos = new Map(remoto.gastos.map((x) => [x.id, x]));
  for (const x of mio.gastos) {
    const otro = gastos.get(x.id);
    if (!otro || fecha(x) >= fecha(otro)) gastos.set(x.id, x);
  }

  const historial = new Map(remoto.historial.map((h) => [h.id, h]));
  for (const h of mio.historial) historial.set(h.id, h);

  return {
    ...remoto,
    miembros,
    gastos: [...gastos.values()].sort((a, b) => (a.creado < b.creado ? -1 : a.creado > b.creado ? 1 : 0)),
    historial: [...historial.values()].sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora)),
    pagados: [...new Set([...(remoto.pagados ?? []), ...(mio.pagados ?? [])])],
    ...(remoto.categorias || mio.categorias ? { categorias: fusionaPropias(remoto.categorias, mio.categorias) } : {}),
  };
}
