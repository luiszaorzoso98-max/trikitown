// Almacén de datos. Hoy guarda en el navegador de este dispositivo (localStorage).
// Es la única puerta a los datos: cuando llegue la base de datos compartida (fase 3)
// se sustituye este fichero y las pantallas no cambian.
import { saldos, pagosMinimos, clavePago } from '../domain/saldos.js';
import { categoriaPorReglas } from './categorias.js';
import { grupoDemo } from './demo.js';
import { hoy } from './fechas.js';

const CLAVE = 'trikitown-v1';
const VACIO = () => ({ version: 1, grupos: [], ajustes: {} });

const disco = (() => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
})();

function lee() {
  try {
    const o = JSON.parse(disco?.getItem(CLAVE) ?? 'null');
    return o?.version === 1 && Array.isArray(o.grupos) ? { ...VACIO(), ...o } : VACIO();
  } catch {
    return VACIO();
  }
}

let E = lee();
const oyentes = new Set();

// Otra pestaña de este mismo navegador ha cambiado algo: se relee y se avisa a la interfaz.
const canal = typeof window !== 'undefined' && 'BroadcastChannel' in window ? new BroadcastChannel(CLAVE) : null;
canal?.addEventListener('message', () => {
  E = lee();
  for (const f of oyentes) f();
});

function guarda() {
  try {
    disco?.setItem(CLAVE, JSON.stringify(E));
  } catch {
    /* sin sitio o en modo privado: los datos siguen en memoria hasta cerrar */
  }
  canal?.postMessage(1);
}

const nuevoId = () => crypto.randomUUID();
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Código de enlace: 12 caracteres al azar, sin letras que se confundan. */
function codigoNuevo() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return [...b].map((x) => ALFABETO[x % ALFABETO.length]).join('');
}

// ---------- Lectura ----------

/** Avisa cuando los datos cambian desde fuera de esta pestaña. Devuelve la función para dejar de escuchar. */
export const suscribe = (f) => (oyentes.add(f), () => oyentes.delete(f));
export const grupos = () => E.grupos;
export const grupo = (id) => E.grupos.find((g) => g.id === id) ?? null;
export const porCodigo = (codigo) => E.grupos.find((g) => g.codigo === codigo) ?? null;
export const ajuste = (clave) => E.ajustes[clave];

export const miembro = (g, id) => g.miembros.find((m) => m.id === id) ?? { id, nombre: 'Alguien', color: 1 };
/** Nombre para mostrar: "Tú" si soy yo. */
export const quien = (g, id) => (id === g.yo ? 'Tú' : miembro(g, id).nombre);
/** Categoría efectiva de un gasto: la elegida a mano o la asignada automáticamente. */
export const catDe = (gasto) => (gasto.categoria === 'ia' ? gasto.catIA || 'otros' : gasto.categoria);

/** Saldos y pagos mínimos del grupo, con la marca de cuáles están hechos. */
export function cuentas(g) {
  const s = saldos(g.miembros.map((m) => m.id), g.gastos);
  const pagos = pagosMinimos(s.saldo, s.orden).map((p) => ({ ...p, clave: clavePago(p), hecho: g.pagados.includes(clavePago(p)) }));
  return { ...s, pagos, vivos: g.gastos.filter((x) => !x.eliminado) };
}

// ---------- Deshacer ----------

export const instantanea = () => JSON.stringify(E);
export function restaura(texto) {
  E = JSON.parse(texto);
  guarda();
}

// ---------- Escritura ----------

export function ponAjuste(clave, valor) {
  E.ajustes[clave] = valor;
  guarda();
}

export function borraTodo() {
  E = VACIO();
  guarda();
}

/** El historial solo crece: cada entrada lleva autor y hora. */
function anota(g, tipo, gasto, antes = null, despues = null, nota = null) {
  g.historial.push({ id: nuevoId(), autor: g.yo, tipo, gasto: gasto?.id ?? null, concepto: gasto?.concepto ?? null, antes, despues, nota, hora: new Date().toISOString() });
}

/** Al cambiar un gasto los pagos se recalculan: solo siguen marcados los que siguen existiendo tal cual. */
function recalculaPagos(g) {
  const s = saldos(g.miembros.map((m) => m.id), g.gastos);
  const vigentes = new Set(pagosMinimos(s.saldo, s.orden).map(clavePago));
  g.pagados = g.pagados.filter((c) => vigentes.has(c));
}

/** Carga (o recarga) el grupo de ejemplo. Con `invitado`, sin elegir todavía quién soy. */
export function cargaDemo({ invitado = false } = {}) {
  const g = grupoDemo();
  for (const x of g.gastos) x.catIA = categoriaPorReglas(x.concepto);
  if (invitado) g.yo = null;
  E.grupos = [g, ...E.grupos.filter((x) => x.id !== g.id)];
  guarda();
  return g.id;
}

/** Quien usa este dispositivo cambia su avatar en un grupo. Vacío vuelve a la inicial. */
export function ponAvatar(gid, avatar) {
  const g = grupo(gid);
  const yo = g?.miembros.find((m) => m.id === g.yo);
  if (!yo) return;
  yo.avatar = avatar || null;
  guarda();
}

/** @param {{ nombre: string, yo: string, otros: string[], avatar?: string|null }} datos `avatar`: el de quien crea el grupo */
export function creaGrupo({ nombre, yo, otros, avatar = null }) {
  const miembros = [yo, ...otros].map((n, i) => ({ id: nuevoId(), nombre: n, color: (i % 7) + 1, avatar: i === 0 ? avatar : null }));
  const g = {
    id: nuevoId(),
    nombre,
    codigo: codigoNuevo(),
    moneda: 'EUR',
    creado: new Date().toISOString(),
    creador: miembros[0].id,
    yo: miembros[0].id,
    miembros,
    gastos: [],
    pagados: [],
    historial: [],
  };
  anota(g, 'grupo', null, null, otros.length);
  E.grupos.unshift(g);
  guarda();
  return g.id;
}

/** Entrar en un grupo: como un miembro que ya existe (`id`) o añadiéndose con un nombre nuevo. */
export function unirse(gid, { id, nombre, avatar = null }) {
  const g = grupo(gid);
  if (!g) return { error: 'sin-grupo' };
  if (!id) {
    const limpio = nombre.trim();
    if (g.miembros.some((m) => m.nombre.toLowerCase() === limpio.toLowerCase())) return { error: 'repetido' };
    id = nuevoId();
    g.miembros.push({ id, nombre: limpio, color: (g.miembros.length % 7) + 1, avatar });
  }
  g.yo = id;
  anota(g, 'miembro', null);
  guarda();
  return { id };
}

export function regeneraEnlace(gid) {
  const g = grupo(gid);
  if (!g || g.yo !== g.creador) return false;
  g.codigo = codigoNuevo();
  guarda();
  return true;
}

/**
 * Alta o edición de un gasto.
 * @param {{ concepto: string, importe: number, pagador: string, participantes: string[], categoria: string }} datos
 * @param {string|null} [id] si viene, se edita ese gasto
 */
export function guardaGasto(gid, datos, id = null) {
  const g = grupo(gid);
  const catIA = categoriaPorReglas(datos.concepto);
  let gasto;
  if (id) {
    gasto = g.gastos.find((x) => x.id === id);
    const antes = gasto.importe;
    Object.assign(gasto, datos, { catIA, editado: true });
    anota(g, 'edicion', gasto, antes, gasto.importe);
  } else {
    gasto = { id: nuevoId(), ...datos, catIA, fecha: hoy(), creado: new Date().toISOString(), editado: false, eliminado: false, revision: null };
    g.gastos.push(gasto);
    anota(g, 'alta', gasto, null, gasto.importe);
  }
  recalculaPagos(g);
  guarda();
  return gasto;
}

/** Borrado lógico: el gasto se queda guardado y se puede restaurar desde el historial. */
export function eliminaGasto(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  gasto.eliminado = true;
  gasto.revision = null;
  anota(g, 'borrado', gasto, null, gasto.importe);
  recalculaPagos(g);
  guarda();
}

export function restauraGasto(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  gasto.eliminado = false;
  anota(g, 'restauracion', gasto, null, gasto.importe);
  recalculaPagos(g);
  guarda();
}

/** @param {{ mensaje?: string, quitar?: string|null }} peticion `quitar`: a quién se propone sacar del reparto */
export function pideRevision(gid, id, { mensaje = '', quitar = null } = {}) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  gasto.revision = { autor: g.yo, mensaje, quitar };
  anota(g, 'revision', gasto, null, null, mensaje || null);
  guarda();
}

/** Acepta el cambio propuesto en una revisión (sacar a alguien del reparto). */
export function aceptaCambio(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  const fuera = gasto.revision?.quitar;
  if (fuera && gasto.participantes.length > 1) gasto.participantes = gasto.participantes.filter((p) => p !== fuera);
  gasto.revision = null;
  gasto.editado = true;
  anota(g, 'cambio-aceptado', gasto, null, gasto.participantes.length);
  recalculaPagos(g);
  guarda();
}

/** Cierra una revisión sin cambiar el gasto. */
export function cierraRevision(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  gasto.revision = null;
  anota(g, 'revision-cerrada', gasto);
  guarda();
}

/** Marca o desmarca un pago como hecho. Devuelve cómo queda. */
export function alternaPago(gid, clave) {
  const g = grupo(gid);
  const estaba = g.pagados.includes(clave);
  g.pagados = estaba ? g.pagados.filter((c) => c !== clave) : [...g.pagados, clave];
  guarda();
  return !estaba;
}
