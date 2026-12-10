// Fotos de tickets (SPEC 3.3 y 3.4): reducir en el móvil, subir, enseñar y limpiar lo que sobra.
// Qué foto vale y cuáles sobran lo decide domain/tickets.js; aquí solo el lienzo y la red.
import * as N from './nube.js?v=0.7.22';
import * as A from './almacen.js?v=0.7.22';
import { medidaReducida, rutaNueva, sobrantes, esRuta, esLocal, LADO_NUBE, LADO_LOCAL, MAX_NUBE, MAX_LOCAL } from '../domain/tickets.js?v=0.7.22';

/** Calidades JPEG que se prueban, de mejor a peor, hasta que la foto cabe. */
const CALIDADES = [0.72, 0.6, 0.48, 0.36];

/** Abre la foto elegida. Con <img> el navegador ya la gira según su orientación. */
function abre(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => (URL.revokeObjectURL(url), ok(img));
    img.onerror = () => (URL.revokeObjectURL(url), mal(new Error('No se puede leer la foto')));
    img.src = url;
  });
}

const aBlob = (lienzo, calidad) => new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', calidad));

/** La foto reducida a JPEG: el lado mayor como mucho `lado` y como mucho `max` bytes. */
async function reduce(archivo, lado, max) {
  const img = await abre(archivo);
  const { ancho, alto } = medidaReducida(img.naturalWidth, img.naturalHeight, lado);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const c = lienzo.getContext('2d');
  c.fillStyle = '#fff'; // una foto con transparencia (una captura) no se queda negra en JPEG
  c.fillRect(0, 0, ancho, alto);
  c.drawImage(img, 0, 0, ancho, alto);
  for (const q of CALIDADES) {
    const blob = await aBlob(lienzo, q);
    if (blob && blob.size <= max) return blob;
  }
  throw new Error('La foto no cabe');
}

const aTexto = (blob) => new Promise((ok, mal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result));
  r.onerror = () => mal(r.error);
  r.readAsDataURL(blob);
});

/** Fotos ya descargadas: ruta → dirección `blob:` para la etiqueta <img>. */
const cache = new Map();

/**
 * Prepara la foto elegida para un gasto del grupo.
 * En la nube: la reduce, le da una ruta nueva y empieza a subirla (`subida`). En el móvil: la guarda dentro del gasto.
 * @returns {Promise<{ ticket: string, url: string, subida: Promise<void> }>}
 */
export async function prepara(g, archivo) {
  if (!A.enLaNube(g)) {
    const texto = await aTexto(await reduce(archivo, LADO_LOCAL, MAX_LOCAL));
    return { ticket: texto, url: texto, subida: Promise.resolve() };
  }
  const blob = await reduce(archivo, LADO_NUBE, MAX_NUBE);
  const ruta = rutaNueva(g.id, crypto.randomUUID());
  const url = URL.createObjectURL(blob);
  cache.set(ruta, Promise.resolve(url));
  const subida = N.subeTicket(ruta, blob).catch((e) => {
    cache.delete(ruta);
    throw e;
  });
  return { ticket: ruta, url, subida };
}

/** La dirección para enseñar la foto de un gasto. Falla si ya no está o no hay conexión. */
export function urlDe(ticket) {
  if (esLocal(ticket)) return Promise.resolve(ticket);
  if (!esRuta(ticket) || !N.activa) return Promise.reject(new Error('Sin foto'));
  if (!cache.has(ticket)) {
    const p = N.bajaTicket(ticket).then((blob) => URL.createObjectURL(blob));
    p.catch(() => cache.delete(ticket)); // si falla, se puede reintentar más tarde
    cache.set(ticket, p);
  }
  return cache.get(ticket);
}

/**
 * Borra, una vez al día por grupo y dispositivo, las fotos que ya no usa ningún gasto (SPEC 3.3).
 * Lo hace cualquier miembro que abra el grupo; si falla, se intenta otro día.
 */
export async function limpia(g) {
  if (!g || !A.enLaNube(g) || !N.usuario()) return;
  const hoy = new Date().toISOString().slice(0, 10);
  const hechas = A.ajuste('ticketsLimpios') ?? {};
  if (hechas[g.id] === hoy) return;
  A.ponAjuste('ticketsLimpios', { ...hechas, [g.id]: hoy });
  try {
    await N.borraTickets(sobrantes(g, await N.listaTickets(g.id)));
  } catch {
    // sin conexión o sin permiso: no pasa nada, se repite mañana
  }
}
