// Nube: la base de datos compartida y las cuentas (Supabase).
// Solo habla con el servidor; qué se guarda y cuándo lo decide almacen.js.
// La dirección y la clave de aquí son públicas a propósito: lo que protege los datos son
// las reglas de la base de datos (cada persona solo lee los grupos en los que ha entrado).

const DIRECCION = 'https://eyirpckaxfkzmxlgarvt.supabase.co';
const CLAVE_PUBLICA = 'sb_publishable_Id6-T9hYJDaEzQJvt3Pc-w_sFIsIlVB';

// La librería se carga antes, desde vendor/, y deja `supabase` como variable global.
// En las pruebas (Node) no existe: la nube queda apagada y la app funciona solo en el dispositivo.
const sb = globalThis.supabase?.createClient
  ? globalThis.supabase.createClient(DIRECCION, CLAVE_PUBLICA, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export const activa = !!sb;

/** @typedef {{ id: string, correo: string|null, anonimo: boolean }} Usuario */
/** @type {Usuario|null} */
let actual = null;
/** Comprobante de la sesión, para llamar a la función de avisos sin esperar a la librería. */
let token = null;
const deSesion = (s) => {
  token = s?.access_token ?? null;
  return s?.user ? { id: s.user.id, correo: s.user.email ?? null, anonimo: !!s.user.is_anonymous } : null;
};

/** Quién tiene la sesión abierta en este dispositivo, o null. */
export const usuario = () => actual;

/**
 * Recupera la sesión guardada (o la que llega en la dirección al volver de Google o de un correo).
 * @param {(evento: string, otraPersona: boolean) => void} alCambiar se llama cuando la sesión cambia
 */
export async function inicia(alCambiar) {
  if (!sb) return null;
  sb.auth.onAuthStateChange((evento, sesion) => {
    const antes = actual?.id ?? null;
    actual = deSesion(sesion);
    // Fuera de la llamada: la librería no admite que se le pidan cosas desde dentro de este aviso.
    setTimeout(() => alCambiar(evento, antes !== (actual?.id ?? null)), 0);
  });
  const { data } = await sb.auth.getSession();
  actual = deSesion(data.session);
  return actual;
}

/** Si no hay sesión, abre una de invitado (sin correo ni contraseña). */
export async function asegura() {
  if (actual) return actual;
  const { data, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  actual = deSesion(data.session);
  return actual;
}

// ---------- Estadísticas de uso (SPEC 3.17) ----------

/**
 * Envía un lote de contadores anónimos. Va sin la sesión, a propósito: el servidor no sabe de quién es.
 * `keepalive` deja que salga aunque la app se esté cerrando.
 */
export function cuentaUso(lote, version) {
  return fetch(`${DIRECCION}/rest/v1/rpc/cuenta_uso`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: CLAVE_PUBLICA, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_lote: lote, p_version: version }),
  });
}

// ---------- Grupos ----------

async function rpc(nombre, args) {
  const { data, error } = await sb.rpc(nombre, args);
  if (error) throw error;
  return data;
}

/** Todos mis grupos: [{ id, datos, version, miembro }]. `miembro` es quién soy en cada uno. */
export async function trae() {
  const [grupos, accesos] = await Promise.all([sb.from('grupos').select('id,datos,version'), sb.from('accesos').select('grupo,miembro')]);
  if (grupos.error || accesos.error) throw grupos.error ?? accesos.error;
  const soy = new Map(accesos.data.map((a) => [a.grupo, a.miembro]));
  return grupos.data.map((g) => ({ ...g, miembro: soy.get(g.id) ?? null }));
}

/** Un grupo mío, o null. */
export async function uno(id) {
  const { data, error } = await sb.from('grupos').select('id,datos,version').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Sube un grupo nuevo. Devuelve su versión. */
export const crea = (datos, miembro) => rpc('crea_grupo', { p_id: datos.id, p_datos: datos, p_miembro: miembro });
/** Guarda un grupo si en el servidor sigue la versión que yo tenía. Devuelve la nueva, o -1 si alguien escribió antes. */
export const guarda = (datos, version) => rpc('guarda_grupo', { p_id: datos.id, p_datos: datos, p_version: version });
/** Entra en un grupo con el código de su enlace. Devuelve { id, datos, version, miembro } o null si no existe. */
export const entra = (codigo, miembro = null) => rpc('entra_grupo', { p_codigo: codigo, p_miembro: miembro });
/** Apunta qué persona del grupo soy. */
export const soy = (id, miembro) => rpc('soy', { p_id: id, p_miembro: miembro });

/** Avisa cada vez que cambia alguno de mis grupos en el servidor. */
export function escucha(alCambiar) {
  sb?.channel('grupos').on('postgres_changes', { event: '*', schema: 'public', table: 'grupos' }, () => alCambiar()).subscribe();
}

// ---------- Fotos de tickets (SPEC 3.3) ----------
// Almacén privado `tickets`: las reglas de la base de datos solo dejan tocar la carpeta de un grupo a sus miembros.

const tickets = () => sb.storage.from('tickets');

/** Sube una foto ya reducida. Nunca sustituye otra: cada foto lleva un nombre nuevo. */
export async function subeTicket(ruta, blob) {
  await asegura();
  const { error } = await tickets().upload(ruta, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
  if (error) throw error;
}

/** Descarga una foto con la sesión. Devuelve el Blob. */
export async function bajaTicket(ruta) {
  const { data, error } = await tickets().download(ruta);
  if (error) throw error;
  return data;
}

/** Lo que hay en la carpeta de un grupo: [{ name, created_at }]. */
export async function listaTickets(grupo) {
  const { data, error } = await tickets().list(grupo, { limit: 1000 });
  if (error) throw error;
  return data ?? [];
}

/** Borra fotos que ya no usa ningún gasto. */
export async function borraTickets(rutas) {
  if (!rutas.length) return;
  const { error } = await tickets().remove(rutas);
  if (error) throw error;
}

// ---------- Avisos al móvil ----------

/** Guarda la suscripción de este dispositivo (endpoint y claves que da el navegador) y su formato. */
export const guardaSuscripcion = (endpoint, p256dh, auth, formato) =>
  rpc('guarda_suscripcion', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_formato: formato });
/** Deja de enviar avisos a este dispositivo. */
export const quitaSuscripcion = (endpoint) => rpc('quita_suscripcion', { p_endpoint: endpoint });

// Tras subir cambios de un grupo se pide a la función `avisa` que avise al resto.
// Se espera un poco para juntar cambios seguidos en un solo aviso; si la app se cierra antes, sale ya.
const ESPERA_AVISO = 2500;
const porAvisar = new Map();

function envia(grupo) {
  clearTimeout(porAvisar.get(grupo));
  porAvisar.delete(grupo);
  if (!token) return;
  const pide = (keepalive) =>
    fetch(`${DIRECCION}/functions/v1/avisa`, {
      method: 'POST',
      keepalive,
      headers: { Authorization: `Bearer ${token}`, apikey: CLAVE_PUBLICA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ grupo }),
    });
  // keepalive deja terminar la llamada aunque se cierre la app; si el navegador no lo admite aquí, sin él.
  pide(true).catch(() => pide(false)).catch(() => {});
}

/** Pide avisar a los demás miembros de un grupo de lo que se acaba de subir. */
export function avisa(grupo) {
  if (!sb) return;
  clearTimeout(porAvisar.get(grupo));
  porAvisar.set(grupo, setTimeout(() => envia(grupo), ESPERA_AVISO));
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') for (const g of [...porAvisar.keys()]) envia(g);
  });
}

// ---------- Cuentas ----------

const aqui = () => location.origin + location.pathname;

const MENSAJES = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  email_not_confirmed: 'Confirma antes tu correo con el enlace que te enviamos',
  weak_password: 'La contraseña necesita al menos 8 caracteres',
  same_password: 'Esa ya es tu contraseña',
  user_already_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña',
  email_exists: 'Ese correo ya tiene cuenta. Entra con tu contraseña',
  email_address_invalid: 'Ese correo no parece válido',
  validation_failed: 'Revisa el correo y la contraseña',
  over_email_send_rate_limit: 'Se han enviado demasiados correos seguidos. Prueba dentro de un rato',
  over_request_rate_limit: 'Demasiados intentos. Prueba dentro de un rato',
};
/** Texto para la persona a partir de un error del servidor. */
const dice = (error) => MENSAJES[error?.code] ?? (error?.name === 'AuthRetryableFetchError' || error instanceof TypeError ? 'Sin conexión. Prueba otra vez' : 'No se ha podido. Prueba otra vez');

/** Crea una cuenta con correo y contraseña. Devuelve { error } o { confirmar: true } si falta abrir el correo. */
export async function registra(correo, clave) {
  const { data, error } = await sb.auth.signUp({ email: correo, password: clave, options: { emailRedirectTo: aqui() } });
  if (error) return { error: dice(error) };
  // Con un correo ya registrado el servidor no lo dice (para no delatar a nadie): devuelve una cuenta sin identidades.
  if (data.user && !data.user.identities?.length) return { error: MENSAJES.user_already_exists };
  return { confirmar: !data.session };
}

export async function entraCorreo(correo, clave) {
  const { error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
  return error ? { error: dice(error) } : {};
}

/** ¿Está activado el acceso con Google en el servidor? */
export async function hayGoogle() {
  try {
    const r = await fetch(`${DIRECCION}/auth/v1/settings`, { headers: { apikey: CLAVE_PUBLICA } });
    return !!(await r.json()).external?.google;
  } catch {
    return false;
  }
}

/** Lleva a la pantalla de Google; al volver, la sesión ya está abierta. */
export async function entraGoogle() {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: aqui() } });
  return error ? { error: dice(error) } : {};
}

/**
 * Entra con el comprobante que da el botón de Google, sin pasar por la página de Supabase.
 * @param {string} token comprobante firmado por Google
 * @param {string} nonce número de un solo uso, sin resumir (a Google se le dio su resumen)
 */
export async function entraGoogleToken(token, nonce) {
  const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token, nonce });
  return error ? { error: dice(error) } : {};
}

export async function cambiaClave(clave) {
  const { error } = await sb.auth.updateUser({ password: clave });
  return error ? { error: dice(error) } : {};
}

/** Envía un correo con un enlace para poner una contraseña nueva. */
export async function olvido(correo) {
  const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: aqui() });
  return error ? { error: dice(error) } : {};
}

/** Cierra la sesión en este dispositivo. */
export async function sal() {
  await sb.auth.signOut({ scope: 'local' });
  actual = null;
}
