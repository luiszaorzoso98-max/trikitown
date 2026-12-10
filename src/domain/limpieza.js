// Limpieza de un grupo que llega de fuera (servidor o almacenamiento del dispositivo).
// Cualquier miembro puede escribir el documento del grupo llamando al servidor sin usar la app, así que
// antes de pintarlo se comprueba que los campos que van a la pantalla sin escapar (identificadores,
// colores, categorías, fechas, importes) tienen la forma esperada. Lo que no la tiene se corrige o se quita.
// Los textos libres (nombres, conceptos, mensajes) se escapan al pintarlos; aquí solo se acorta su largo.

import { ticketValido } from './tickets.js?v=0.7.23';
import { propiasValidas } from './propias.js?v=0.7.23';

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const CODIGO = /^[A-Za-z0-9_-]{6,40}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const PAGADO = /^[A-Za-z0-9_-]{1,64}>[A-Za-z0-9_-]{1,64}:\d{1,12}$/;
const MAXIMO = 100_000_000; // 1.000.000,00 € en céntimos
const COLORES = 7;

/** Categorías que entiende la app ('ia' = la elige la app por el concepto). */
export const CATEGORIAS = ['aloj', 'rest', 'sup', 'taxi', 'visit', 'noche', 'otros', 'ia'];

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const id = (x) => (typeof x === 'string' && ID.test(x) ? x : null);
const texto = (x, largo) => (typeof x === 'string' ? x.slice(0, largo) : '');
const hora = (x) => (typeof x === 'string' && x.length <= 40 && /^[0-9T:.\-+Z]+$/.test(x) ? x : null);
/** Céntimos: entero entre 0 y el máximo; si no, `fuera`. */
const centimos = (x, fuera = 0) => (Number.isInteger(x) && x >= 0 && x <= MAXIMO ? x : fuera);

/** El gasto de antes de una edición: solo los campos que se comparan, en su forma. Null si no tiene a nadie en el reparto. */
function limpiaFoto(a, esMiembro, categorias, grupo) {
  const participantes = [...new Set(Array.isArray(a.participantes) ? a.participantes.filter(esMiembro) : [])];
  if (!participantes.length) return null;
  const fijos = esObjeto(a.fijos)
    ? Object.fromEntries(Object.entries(a.fijos).filter(([k, v]) => participantes.includes(k) && centimos(v, -1) >= 0))
    : null;
  return {
    concepto: texto(a.concepto, 120),
    importe: centimos(a.importe),
    pagador: a.pagador,
    participantes,
    fijos: fijos && Object.keys(fijos).length ? fijos : null,
    categoria: categorias.includes(a.categoria) ? a.categoria : 'otros',
    ...(a.ticket != null ? { ticket: ticketValido(a.ticket, grupo) } : {}),
  };
}

/**
 * Devuelve una copia del grupo con sus campos en la forma esperada, o null si no se puede usar.
 * Conserva los campos que no conoce (como los propios del dispositivo), porque no se pintan.
 * @param {any} g
 * @param {string[]} [categorias]
 */
export function limpiaGrupo(g, categorias = CATEGORIAS) {
  if (!esObjeto(g) || !id(g.id)) return null;
  const base = categorias;
  const propias = propiasValidas(g.categorias); // las escritas a mano en el grupo (SPEC 3.3)
  categorias = [...base, ...propias.map((p) => p.id)];

  const vistos = new Set();
  const miembros = (Array.isArray(g.miembros) ? g.miembros : [])
    .filter((m) => esObjeto(m) && id(m.id) && !vistos.has(m.id) && vistos.add(m.id))
    .map((m) => {
      const color = Number.isInteger(m.color) && m.color >= 1 && m.color <= COLORES ? m.color : 1;
      const limpio = { ...m, nombre: texto(m.nombre, 40) || 'Sin nombre', color };
      if (typeof m.avatar === 'string' && m.avatar.length <= 16) limpio.avatar = m.avatar;
      else delete limpio.avatar;
      return limpio;
    });
  const esMiembro = (x) => (typeof x === 'string' && vistos.has(x) ? x : null);

  const gastos = (Array.isArray(g.gastos) ? g.gastos : [])
    .filter((x) => esObjeto(x) && id(x.id) && esMiembro(x.pagador))
    .map((x) => {
      const participantes = [...new Set(Array.isArray(x.participantes) ? x.participantes.filter(esMiembro) : [])];
      const fijos = esObjeto(x.fijos)
        ? Object.fromEntries(Object.entries(x.fijos).filter(([k, v]) => participantes.includes(k) && centimos(v, -1) >= 0))
        : null;
      const r = x.revision;
      let revision = null;
      if (esObjeto(r) && esMiembro(r.autor) && r.tipo === 'edicion') {
        // Edición en revisión (SPEC 3.6): el gasto de antes viaja dentro y se limpia igual que un gasto.
        const a = r.antes;
        const antes = esObjeto(a) && esMiembro(a.pagador) ? limpiaFoto(a, esMiembro, categorias, g.id) : null;
        revision = antes ? { tipo: 'edicion', autor: r.autor, antes } : null;
      } else if (esObjeto(r) && esMiembro(r.autor)) {
        // Petición de revisión de antes del 10/12/2026.
        revision = { autor: r.autor, mensaje: texto(r.mensaje, 300), quitar: esMiembro(r.quitar), importe: centimos(r.importe, null) || null };
        for (const k of ['mensaje', 'quitar', 'importe']) if (!(k in r)) delete revision[k];
      }
      const limpio = {
        ...x,
        concepto: texto(x.concepto, 120),
        importe: centimos(x.importe),
        participantes,
        fijos: fijos && Object.keys(fijos).length ? fijos : null,
        categoria: categorias.includes(x.categoria) ? x.categoria : 'otros',
        fecha: typeof x.fecha === 'string' && FECHA.test(x.fecha) ? x.fecha : (hora(x.creado) ?? '2000-01-01').slice(0, 10),
        editado: x.editado === true,
        eliminado: x.eliminado === true,
        revision,
      };
      if (x.ticket !== undefined) limpio.ticket = ticketValido(x.ticket, g.id); // la foto del ticket (SPEC 3.3)
      if (x.catIA !== undefined) limpio.catIA = base.includes(x.catIA) && x.catIA !== 'ia' ? x.catIA : 'otros'; // la automática no usa las propias
      for (const k of ['creado', 'modificado']) if (x[k] !== undefined) limpio[k] = hora(x[k]);
      for (const k of ['fijos', 'revision', 'editado', 'eliminado']) if (!(k in x)) delete limpio[k]; // no se añaden campos que no estaban
      return limpio;
    })
    .filter((x) => x.participantes.length > 0); // sin nadie entre quien repartir no se puede usar

  const historial = (Array.isArray(g.historial) ? g.historial : [])
    .filter((h) => esObjeto(h) && typeof h.tipo === 'string' && /^[a-z-]{1,30}$/.test(h.tipo))
    .map((h) => {
      const limpio = {
        ...h,
        id: id(h.id),
        autor: id(h.autor),
        gasto: id(h.gasto),
        concepto: h.concepto == null ? null : texto(h.concepto, 120),
        antes: h.antes == null ? null : centimos(h.antes, null),
        despues: h.despues == null ? null : centimos(h.despues, null),
        nota: h.nota == null ? null : texto(h.nota, 300),
        hora: hora(h.hora),
      };
      if (h.quitar !== undefined) limpio.quitar = id(h.quitar);
      if (h.pago !== undefined) limpio.pago = esObjeto(h.pago) ? { de: id(h.pago.de), a: id(h.pago.a) } : null;
      for (const k of ['id', 'autor', 'gasto', 'concepto', 'antes', 'despues', 'nota', 'hora']) if (!(k in h)) delete limpio[k];
      return limpio;
    });

  const limpio = {
    ...g,
    nombre: texto(g.nombre, 60) || 'Grupo',
    codigo: typeof g.codigo === 'string' && CODIGO.test(g.codigo) ? g.codigo : null,
    creador: id(g.creador),
    miembros,
    gastos,
    historial,
    pagados: (Array.isArray(g.pagados) ? g.pagados : []).filter((p) => typeof p === 'string' && PAGADO.test(p)),
  };
  if ('yo' in g) limpio.yo = esMiembro(g.yo);
  if ('categorias' in g) limpio.categorias = propias;
  for (const k of ['codigo', 'creador']) if (!(k in g)) delete limpio[k];
  return limpio;
}
