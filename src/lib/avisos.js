// Avisos al móvil (Web Push), SPEC 3.12. Pide el permiso, registra el service worker (sw.js)
// y guarda en la nube dónde enviar los avisos de este dispositivo.
// La clave de aquí es la pública: la privada, la que firma los avisos, solo está en Supabase.
import * as N from './nube.js?v=0.7.23';

const CLAVE_PUBLICA = 'BBAdVdUAkElzU4J307u5UnRcq9niw0dfY9P8C-en0BFerCFxnmuQKalCpzswbxWW7kIo5Y97t8wx7OyWg2N8ZVo';

/** Formatos del aviso: [valor, nombre, explicación]. */
export const FORMATOS = [
  ['completa', 'Completa', 'Quién añadió qué, el importe y tu saldo en ese grupo.'],
  ['saldo', 'Compacta', 'Una línea: el gasto, su importe y tu saldo. Solo si cambia tu saldo.'],
];

/** ¿Este navegador puede recibir avisos? En iPhone, solo con la app instalada. */
export const hay = typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof PushManager !== 'undefined' && typeof Notification !== 'undefined';
/** 'default' (aún no se ha preguntado), 'granted' o 'denied'. */
export const permiso = () => (hay ? Notification.permission : 'denied');

const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const registro = async () => (await navigator.serviceWorker.getRegistration('./')) ?? navigator.serviceWorker.register('sw.js', { scope: './' });
const suscripcion = async () => (await navigator.serviceWorker.getRegistration('./'))?.pushManager.getSubscription() ?? null;

async function guarda(sub, formato) {
  const { endpoint, keys } = sub.toJSON();
  await N.asegura(); // un invitado también recibe avisos: su sesión anónima es la que se guarda
  await N.guardaSuscripcion(endpoint, keys.p256dh, keys.auth, formato);
}

/**
 * Pide permiso y activa los avisos en este dispositivo. Llamar desde un toque: el sistema lo exige.
 * @returns {Promise<'granted'|'denied'|'default'|'error'>}
 */
export async function activa(formato) {
  if (!hay) return 'denied';
  const p = await Notification.requestPermission();
  if (p !== 'granted') return p;
  try {
    const reg = await registro();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(CLAVE_PUBLICA) }));
    await guarda(sub, formato);
    return 'granted';
  } catch {
    return 'error';
  }
}

/** Cambia el formato, o vuelve a guardar la suscripción a nombre de la sesión actual. */
export async function actualiza(formato) {
  if (!hay || permiso() !== 'granted') return false;
  const sub = await suscripcion().catch(() => null);
  if (!sub) return false;
  await guarda(sub, formato).catch(() => null);
  return true;
}

/** Apaga los avisos en este dispositivo. */
export async function desactiva() {
  if (!hay) return;
  const sub = await suscripcion().catch(() => null);
  if (!sub) return;
  await N.quitaSuscripcion(sub.endpoint).catch(() => null);
  await sub.unsubscribe().catch(() => null);
}

/** Al abrir la app se quita el globo del icono. */
export function limpiaGlobo() {
  if (typeof navigator !== 'undefined' && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
}

/** Tocar un aviso con la app ya abierta: el service worker dice qué grupo abrir. */
export function alTocarAviso(fn) {
  if (hay) navigator.serviceWorker.addEventListener('message', (ev) => ev.data?.abre && fn(String(ev.data.abre)));
}
