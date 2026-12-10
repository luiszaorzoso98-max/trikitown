// Estadísticas de uso anónimas (SPEC 3.17).
// Suma en memoria cuántas veces pasa cada cosa y lo envía junto al salir de la app o cada 30 s.
// Nunca lleva quién, en qué grupo, nombres, conceptos ni importes, y no guarda nada en el dispositivo.
// Quién envía y cuándo se puede contar lo decide app.js con `configura`; aquí no se toca la red ni la interfaz.

/** Los únicos eventos que acepta el servidor (la misma lista está en la migración de la tabla `uso`). */
export const EVENTOS = [
  'abre', 'entra-enlace', 'cuenta', 'grupo-crea', 'pantalla',
  'gasto-abre', 'gasto-guarda', 'gasto-abandona', 'gasto-edita', 'importes-mano', 'categoria-cambia',
  'desliza', 'revision', 'pago-marca', 'recuerda', 'informe', 'invita', 'deshacer', 'busca',
  'avisos-activa', 'tema', 'error',
];

/** Como mucho, entradas distintas por envío (el servidor ignora lotes más grandes). */
export const MAX_LOTE = 50;

/** El tiempo, por tramos: nunca se envía la duración exacta. */
export function tramoTiempo(ms) {
  if (ms < 10_000) return 'menos10';
  if (ms < 30_000) return '10a30';
  if (ms < 120_000) return '30a120';
  return 'mas120';
}

/** Lo que se escribe en pantalla o tramo: letras minúsculas, cifras y guiones, como en el servidor. */
const limpio = (s) => (/^[a-z0-9-]{1,20}$/.test(s ?? '') ? s : '');

/** @type {(lote: {e: string, p?: string, t?: string, n: number}[]) => unknown} */
let enviar = () => {};
/** @type {() => boolean} */
let puede = () => false;
/** @type {Map<string, number>} evento|pantalla|tramo → veces */
const cola = new Map();

/**
 * @param {{ envia: typeof enviar, puede: typeof puede }} o
 *   envia: manda un lote al servidor; puede: si ahora se puede contar (interruptor, ejemplo, local)
 */
export function configura(o) {
  enviar = o.envia;
  puede = o.puede;
}

/** Suma una vez el evento. Si no se puede contar ahora, no hace nada. */
export function anota(evento, pantalla = '', tramo = '') {
  if (!EVENTOS.includes(evento)) return;
  try {
    if (!puede()) return;
  } catch {
    return;
  }
  const clave = `${evento}|${limpio(pantalla)}|${limpio(tramo)}`;
  cola.set(clave, (cola.get(clave) ?? 0) + 1);
  if (cola.size >= MAX_LOTE) vacia();
}

/** Lo que queda por enviar, en el formato del servidor. */
export function pendientes() {
  return [...cola].map(([clave, n]) => {
    const [e, p, t] = clave.split('|');
    return { e, ...(p && { p }), ...(t && { t }), n: Math.min(n, 100) };
  });
}

/** Envía lo pendiente y lo olvida. Si el envío falla, se pierde: no se reintenta ni se guarda. */
export function vacia() {
  if (!cola.size) return;
  const lote = pendientes().slice(0, MAX_LOTE);
  cola.clear();
  try {
    Promise.resolve(enviar(lote)).catch(() => {});
  } catch {
    // sin red o sin servidor: se pierde
  }
}

// ---------- Tiempo en cada pantalla ----------

let actual = '';
let desde = 0;
let pausada = false;

function cierra(ahora) {
  if (actual && !pausada) anota('pantalla', actual, tramoTiempo(ahora - desde));
}

/** Se llama al pintar una pantalla: si es otra, cuenta la anterior con su tiempo. */
export function pantalla(nombre, ahora = Date.now()) {
  nombre = limpio(nombre);
  if (nombre === actual && !pausada) return;
  if (nombre !== actual) cierra(ahora);
  actual = nombre;
  desde = ahora;
  pausada = false;
}

/** La app pasa a segundo plano: cuenta la pantalla que se estaba viendo y envía. */
export function pausa(ahora = Date.now()) {
  cierra(ahora);
  pausada = true;
  vacia();
}

/** La app vuelve: el tiempo de la pantalla empieza de nuevo. */
export function sigue(ahora = Date.now()) {
  if (!pausada) return;
  desde = ahora;
  pausada = false;
}
