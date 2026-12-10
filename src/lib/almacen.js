// Almacén de datos. Es la única puerta a los datos para las pantallas.
// Todo se lee y se escribe primero en este dispositivo (localStorage), al instante; después se
// sincroniza con la base de datos compartida (nube.js) para que el resto del grupo lo vea.
import { saldos, pagosMinimos, clavePago, propuesta, fijosValidos, comparaEdicion, CAMPOS_EDICION } from '../domain/saldos.js?v=0.7.23';
export { propuesta, comparaEdicion };
import { fusiona } from '../domain/fusion.js?v=0.7.23';
import { limpiaGrupo } from '../domain/limpieza.js?v=0.7.23';
import * as N from './nube.js?v=0.7.23';
import { categoriaPorReglas, CATS } from './categorias.js?v=0.7.23';
import { buscaOAnade, propiasValidas } from '../domain/propias.js?v=0.7.23';
import { grupoDemo } from './demo.js?v=0.7.23';
import { hoy } from './fechas.js?v=0.7.23';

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
    // Los grupos se limpian también aquí: pueden venir de una versión anterior que no limpiaba (ver limpieza.js).
    return o?.version === 1 && Array.isArray(o.grupos) ? { ...VACIO(), ...o, grupos: o.grupos.map((g) => limpiaGrupo(g)).filter(Boolean) } : VACIO();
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

function guardaLocal() {
  try {
    disco?.setItem(CLAVE, JSON.stringify(E));
  } catch {
    /* sin sitio o en modo privado: los datos siguen en memoria hasta cerrar */
  }
  canal?.postMessage(1);
}

// ---------- Sincronización con la nube ----------

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;
/** ¿Este grupo se comparte? El de ejemplo no, ni los que han perdido su enlace (`suelto`). */
const enNube = (g) => N.activa && ES_UUID.test(g.id) && !g.suelto;
/** ¿El grupo se comparte por el servidor? Si no (el ejemplo), sus fotos van dentro del grupo (SPEC 3.3). */
export const enLaNube = (g) => enNube(g);
/** Un grupo que llega del servidor, ya limpio (cualquier miembro puede escribir en él sin usar la app). Null si no se puede usar. */
function desdeNube(r) {
  const datos = r ? limpiaGrupo(r.datos) : null;
  return datos ? { ...r, datos } : null;
}

/** Lo que viaja al servidor: el grupo sin lo que es propio de este dispositivo. */
function paraNube(g) {
  const { yo, v, sucio, suelto, yoNube, ...resto } = g;
  return resto;
}

// Texto de cada grupo tal como está en el servidor, para saber cuáles tienen cambios sin subir.
const subido = new Map();
for (const g of E.grupos) if (!g.sucio) subido.set(g.id, JSON.stringify(paraNube(g)));
let falloNube = false;
let reloj = null;

/** Guarda en el dispositivo y deja programada la subida de lo que haya cambiado. */
function guarda() {
  for (const g of E.grupos) if (enNube(g) && subido.get(g.id) !== JSON.stringify(paraNube(g))) g.sucio = true;
  guardaLocal();
  if (!N.activa) return;
  clearTimeout(reloj);
  reloj = setTimeout(sincroniza, 500);
}

/** Pone en un grupo local lo que hay en el servidor, conservando quién soy. */
function ponRemoto(l, r, miembro) {
  const yo = l.yo ?? miembro ?? null;
  for (const k of Object.keys(l)) delete l[k];
  Object.assign(l, r.datos, { yo, v: r.version, yoNube: miembro ?? null });
  subido.set(l.id, JSON.stringify(paraNube(l)));
}

/** Mezcla un grupo local con cambios sin subir con lo que hay en el servidor. Queda pendiente de subir. */
function mezcla(l, r) {
  const { yo, yoNube } = l;
  const junto = fusiona({ ...paraNube(l), yo }, r.datos);
  for (const k of Object.keys(l)) delete l[k];
  Object.assign(l, junto, { yo, yoNube, v: r.version, sucio: true });
  recalculaPagos(l);
}

// Hasta que no se sabe si hay una sesión guardada no se abre otra: se espera a `lista`.
let lista = Promise.resolve();

async function pasada() {
  await lista;
  if (!N.usuario() && !E.grupos.some(enNube)) return; // ni sesión que leer ni nada que subir
  await N.asegura();
  const remotos = (await N.trae()).map(desdeNube).filter(Boolean);
  const vistos = new Set(remotos.map((r) => r.id));

  // 1. Lo del servidor llega al dispositivo.
  for (const r of remotos) {
    const l = grupo(r.id);
    if (!l) E.grupos.push({ ...r.datos, yo: r.miembro ?? null, v: r.version, yoNube: r.miembro ?? null });
    else if (!l.sucio) {
      if (l.v !== r.version || l.yoNube !== (r.miembro ?? null)) ponRemoto(l, r, r.miembro);
    } else if (l.v !== r.version) mezcla(l, r);
    if (!subido.has(r.id)) subido.set(r.id, JSON.stringify(r.datos));
  }

  // 2. Grupos de este dispositivo que esta sesión no tiene en el servidor.
  for (const l of E.grupos.filter((g) => enNube(g) && !vistos.has(g.id))) {
    if (l.v == null) {
      // Nunca se subió (creado sin conexión o con una versión anterior de la app).
      const texto = JSON.stringify(paraNube(l));
      l.v = await N.crea(JSON.parse(texto), l.yo);
      l.yoNube = l.yo;
      subido.set(l.id, texto);
      l.sucio = JSON.stringify(paraNube(l)) !== texto;
    } else {
      // Se subió con otra sesión (por ejemplo como invitado, antes de entrar con cuenta): se entra con su enlace.
      const r = desdeNube(await N.entra(l.codigo, l.yo));
      if (!r) l.suelto = true;
      else if (l.sucio) mezcla(l, r);
      else ponRemoto(l, r, r.miembro);
    }
  }

  // 3. Lo cambiado aquí sube al servidor.
  for (const l of E.grupos.filter((g) => enNube(g) && g.v != null)) {
    if (l.yo && l.yo !== l.yoNube) {
      await N.soy(l.id, l.yo);
      l.yoNube = l.yo;
    }
    for (let intento = 0; l.sucio && intento < 3; intento++) {
      const texto = JSON.stringify(paraNube(l));
      const version = await N.guarda(JSON.parse(texto), l.v);
      if (version > 0) {
        l.v = version;
        subido.set(l.id, texto);
        N.avisa(l.id); // los demás miembros reciben un aviso en el móvil (SPEC 3.12)
        l.sucio = JSON.stringify(paraNube(l)) !== texto; // por si se ha tocado mientras subía
      } else {
        const r = desdeNube(await N.uno(l.id)); // alguien escribió antes: se mezcla y se reintenta
        if (!r) break;
        mezcla(l, r);
      }
    }
  }
  falloNube = false;
  guardaLocal();
  for (const f of oyentes) f();
}

let enMarcha = null;
let otraVez = false;
/** Trae lo nuevo del servidor y sube lo pendiente. Si ya hay una pasada en curso, encadena otra. */
export function sincroniza() {
  if (!N.activa) return Promise.resolve();
  if (enMarcha) {
    otraVez = true;
    return enMarcha;
  }
  enMarcha = pasada()
    .catch(() => {
      falloNube = true; // sin conexión o servidor caído: lo pendiente sigue marcado y se reintenta
    })
    .finally(() => {
      enMarcha = null;
      if (otraVez) {
        otraVez = false;
        sincroniza();
      }
    });
  return enMarcha;
}

/**
 * Enciende la nube: recupera la sesión, sincroniza y se queda escuchando cambios.
 * @param {(evento: string) => void} alCambiarSesion aviso para la interfaz (entrar, salir, contraseña nueva…)
 */
export async function conecta(alCambiarSesion) {
  if (!N.activa) return;
  lista = N.inicia((evento, otraPersona) => {
    if (otraPersona && N.usuario()) sincroniza();
    alCambiarSesion(evento);
  }).catch(() => null);
  await lista;
  N.escucha(sincroniza);
  addEventListener('online', sincroniza);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sincroniza());
  await sincroniza();
}

/** Estado de la nube para la pantalla de ajustes. */
export const nube = () => ({ activa: N.activa, usuario: N.usuario(), pendiente: E.grupos.some((g) => enNube(g) && (g.sucio || g.v == null)), fallo: falloNube });

/** Abre un grupo que este dispositivo no conoce a partir del código de su enlace. Devuelve el grupo o null. */
export async function traePorCodigo(codigo) {
  if (!N.activa) return null;
  await lista;
  await N.asegura();
  const r = desdeNube(await N.entra(codigo, null));
  if (!r) return null;
  const l = grupo(r.id);
  if (l) ponRemoto(l, r, r.miembro);
  else {
    E.grupos.unshift({ ...r.datos, yo: r.miembro ?? null, v: r.version, yoNube: r.miembro ?? null });
    subido.set(r.id, JSON.stringify(r.datos));
  }
  guardaLocal();
  return grupo(r.id);
}

/** Cierra la sesión: sube lo pendiente y quita de este dispositivo los grupos compartidos. */
export async function cierraSesion() {
  await sincroniza();
  await N.sal();
  E.grupos = E.grupos.filter((g) => !(enNube(g) && g.v != null));
  guardaLocal();
}

const nuevoId = () => crypto.randomUUID();
/** Id de una categoría propia: p- y 10 letras o cifras. */
export const idPropia = () => `p-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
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

/** El grupo de ejemplo (el viaje a la India): vive solo en este dispositivo y nunca se sube. */
export const esEjemplo = (g) => String(g?.id ?? '').startsWith('demo-');

// ---------- Archivados ----------
// Archivar es una marca personal de este dispositivo (SPEC 3.11): no toca los datos del grupo.
// Se guarda la hora en que se archivó para saber si después otra persona ha cambiado gastos.

const CAMBIOS_DE_GASTO = new Set(['alta', 'edicion', 'borrado', 'restauracion', 'revision', 'cambio-aceptado']); // 'revision': peticiones de antes del 10/12/2026
export const archivado = (g) => !!E.ajustes.archivados?.[g.id];

/** Grupos archivados en los que otra persona ha cambiado gastos desde entonces: vuelven a activos. Devuelve sus nombres. */
export function despiertaArchivados() {
  const a = E.ajustes.archivados;
  if (!a) return [];
  const vuelven = [];
  for (const [gid, hora] of Object.entries(a)) {
    const g = grupo(gid);
    if (g?.historial?.some((h) => h.hora > hora && h.autor !== g.yo && CAMBIOS_DE_GASTO.has(h.tipo))) {
      delete a[gid];
      vuelven.push(g.nombre);
    }
  }
  if (vuelven.length) guardaLocal();
  return vuelven;
}

// ---------- Deshacer ----------

export const instantanea = () => JSON.stringify(E);
export function restaura(texto) {
  const ahora = new Map(E.grupos.map((g) => [g.id, g]));
  E = JSON.parse(texto);
  // La foto es de antes de subir: se conserva la versión del servidor que se conoce ahora.
  for (const g of E.grupos) {
    const a = ahora.get(g.id);
    if (a?.v != null) Object.assign(g, { v: a.v, yoNube: a.yoNube });
  }
  guarda();
}

// ---------- Escritura ----------

export function ponAjuste(clave, valor) {
  E.ajustes[clave] = valor;
  guarda();
}

/** Archiva o desarchiva un grupo para quien usa este dispositivo. */
export function archiva(gid, si) {
  const a = { ...(E.ajustes.archivados ?? {}) };
  if (si) a[gid] = new Date().toISOString();
  else delete a[gid];
  E.ajustes.archivados = a;
  guardaLocal();
}

/** Quita el grupo de ejemplo de este dispositivo. Solo el de ejemplo: los compartidos no se borran desde aquí. */
export function quitaEjemplo(gid) {
  if (!esEjemplo(grupo(gid))) return;
  E.grupos = E.grupos.filter((g) => g.id !== gid);
  if (E.ajustes.archivados?.[gid]) delete E.ajustes.archivados[gid];
  guardaLocal();
}

/** Vacía este dispositivo. Los grupos compartidos siguen en el servidor para el resto de personas. */
export function borraTodo() {
  E = VACIO();
  subido.clear();
  guardaLocal();
}

/** El historial solo crece: cada entrada lleva autor y hora. `extra`: datos propios de algunos tipos (el pago). */
function anota(g, tipo, gasto, antes = null, despues = null, nota = null, extra = {}) {
  const hora = new Date().toISOString();
  if (gasto) gasto.modificado = hora; // para saber qué cambio es el más reciente al fusionar dos copias
  g.historial.push({ id: nuevoId(), autor: g.yo, tipo, gasto: gasto?.id ?? null, concepto: gasto?.concepto ?? null, antes, despues, nota, hora, ...extra });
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
  E.grupos = [g, ...E.grupos.filter((x) => !esEjemplo(x))]; // también quita un ejemplo anterior (el de Lisboa)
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
 * @param {{ concepto: string, importe: number, pagador: string, participantes: string[], fijos?: Record<string, number>|null, categoria: string, ticket?: string|null, nueva?: { id: string, n: string, c: number }|null }} datos
 *   `fijos`: importes a mano en céntimos (SPEC 3.3); sin ellos, a partes iguales. `ticket`: la foto (SPEC 3.3); null la quita.
 *   `nueva`: categoría escrita a mano en el panel; si es la elegida, se añade a las del grupo (o se usa la que ya tenga ese nombre).
 * @param {string|null} [id] si viene, se edita ese gasto
 */
export function guardaGasto(gid, datos, id = null) {
  const g = grupo(gid);
  const catIA = categoriaPorReglas(datos.concepto);
  const { nueva, ...resto } = datos;
  datos = resto;
  if (nueva && datos.categoria === nueva.id) {
    const fijas = Object.entries(CATS).map(([cid, c]) => ({ id: cid, n: c.n }));
    const r = buscaOAnade(propiasValidas(g.categorias), nueva.n, nueva.id, fijas);
    if ('error' in r) datos.categoria = 'otros'; // otro móvil llenó las 5 mientras tanto
    else {
      datos.categoria = r.id;
      if (r.nueva) g.categorias = r.propias;
    }
  }
  datos = { ...datos, fijos: fijosValidos(datos.importe, datos.participantes, datos.fijos) };
  let gasto;
  if (id) {
    gasto = g.gastos.find((x) => x.id === id);
    const foto = fotoDe(gasto);
    if (!comparaEdicion(foto, { ...foto, ...datos }).hay) return gasto; // guardar sin cambiar nada no es una edición
    // Toda edición a mano queda en revisión (SPEC 3.6). Si ya lo estaba, se compara con cómo era antes de la primera.
    const enRevision = gasto.revision?.tipo === 'edicion' ? gasto.revision.antes : null;
    Object.assign(gasto, datos, { catIA, editado: true });
    if (!gasto.ticket) delete gasto.ticket;
    const original = enRevision ?? foto;
    // Si con la nueva edición vuelve a ser como era, ya no hay nada que revisar.
    gasto.revision = g.miembros.length > 1 && comparaEdicion(original, fotoDe(gasto)).hay ? { tipo: 'edicion', autor: g.yo, antes: original } : null;
    anota(g, 'edicion', gasto, foto.importe, gasto.importe);
  } else {
    gasto = { id: nuevoId(), ...datos, catIA, fecha: hoy(), creado: new Date().toISOString(), editado: false, eliminado: false, revision: null };
    if (!gasto.ticket) delete gasto.ticket;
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

/** Lo que se guarda del gasto para compararlo después y poder volver a él (SPEC 3.6). */
function fotoDe(gasto) {
  const f = Object.fromEntries(CAMPOS_EDICION.map((k) => [k, structuredClone(gasto[k] ?? null)]));
  if (f.ticket == null) delete f.ticket; // sin foto, el campo no se guarda
  return { ...f, participantes: f.participantes ?? [] };
}

/** Aprueba una edición en revisión: el gasto se queda como está. No la puede aprobar quien la hizo. */
export function apruebaEdicion(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  if (gasto?.revision?.tipo !== 'edicion' || gasto.revision.autor === g.yo) return false;
  gasto.revision = null;
  anota(g, 'edicion-aprobada', gasto);
  guarda();
  return true;
}

/**
 * Vuelve un gasto en revisión a como estaba antes de la primera edición. No lo puede hacer quien lo editó.
 * En el historial queda como una edición más, para que avise igual que cualquier cambio.
 */
export function deshaceEdicion(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  if (gasto?.revision?.tipo !== 'edicion' || gasto.revision.autor === g.yo) return false;
  const despues = gasto.importe;
  const antes = gasto.revision.antes;
  Object.assign(gasto, structuredClone(antes), { catIA: categoriaPorReglas(antes.concepto), revision: null });
  gasto.fijos = fijosValidos(gasto.importe, gasto.participantes, gasto.fijos);
  anota(g, 'edicion', gasto, despues, gasto.importe, null, { vuelta: true });
  recalculaPagos(g);
  guarda();
  return true;
}

/** Peticiones de revisión de antes del 10/12/2026: acepta el cambio propuesto. No lo puede aceptar quien lo pidió. */
export function aceptaCambio(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  if (!gasto.revision || gasto.revision.autor === g.yo) return false;
  const p = propuesta(gasto);
  const antes = gasto.importe;
  gasto.importe = p.importe[1];
  if (p.fuera) gasto.participantes = gasto.participantes.filter((x) => x !== p.fuera);
  gasto.fijos = p.fijos[1]; // quien sale pierde su importe a mano; si ya no caben, a partes iguales (SPEC 5, 2c)
  gasto.revision = null;
  gasto.editado = true;
  anota(g, 'cambio-aceptado', gasto, antes, gasto.importe, null, { quitar: p.fuera, entre: gasto.participantes.length });
  recalculaPagos(g);
  guarda();
  return true;
}

/** Peticiones de revisión de antes del 10/12/2026: se cierra sin cambiar el gasto. Si la cierra quien la pidió, queda como retirada. */
export function cierraRevision(gid, id) {
  const g = grupo(gid);
  const gasto = g.gastos.find((x) => x.id === id);
  const mia = gasto.revision?.autor === g.yo;
  gasto.revision = null;
  anota(g, mia ? 'revision-retirada' : 'revision-cerrada', gasto);
  guarda();
}

/**
 * Marca o desmarca un pago como hecho y lo anota en el historial (tipos `pago` y `pago-quitado`).
 * Marcarlo avisa a la otra persona del pago (SPEC 3.12). Devuelve cómo queda.
 */
export function alternaPago(gid, clave) {
  const g = grupo(gid);
  const p = cuentas(g).pagos.find((x) => x.clave === clave);
  if (!p) return false;
  const estaba = g.pagados.includes(clave);
  g.pagados = estaba ? g.pagados.filter((c) => c !== clave) : [...g.pagados, clave];
  anota(g, estaba ? 'pago-quitado' : 'pago', null, null, p.importe, null, { pago: { de: p.de, a: p.a } });
  guarda();
  return !estaba;
}
