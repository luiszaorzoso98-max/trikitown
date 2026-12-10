// Fotos de tickets (SPEC 3.3 y 3.4): cálculos sin pantalla ni red.
// Un gasto guarda en `ticket` la ruta de su foto en el almacén (`<id del grupo>/<id>.jpg`) o, en los
// grupos que solo viven en el móvil, la foto misma como `data:image/jpeg;base64,…`.

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const RUTA = new RegExp(`^(${UUID})/${UUID}\\.jpg$`);
const DATOS = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

/** Lado mayor de la foto: en la nube y en el móvil (más pequeña, porque va dentro del grupo). */
export const LADO_NUBE = 1600;
export const LADO_LOCAL = 900;
/** Lo más que se sube (lo mismo que admite el almacén) y lo más que se guarda dentro de un grupo local. */
export const MAX_NUBE = 1_000_000;
export const MAX_LOCAL = 200_000;
/** Días que se guarda la foto de un gasto eliminado, por si se restaura. */
export const DIAS_ELIMINADO = 30;
/** Una foto sin gasto se deja un día: puede ser de un gasto que alguien está apuntando ahora. */
const HORAS_HUERFANA = 24;
const DIA = 86_400_000;

/** ¿Es una ruta del almacén? */
export const esRuta = (x) => typeof x === 'string' && RUTA.test(x);
/** ¿Es una foto guardada dentro del grupo? */
export const esLocal = (x) => typeof x === 'string' && x.length <= MAX_LOCAL * 1.4 && DATOS.test(x);

/**
 * La foto de un gasto que llega de fuera, en su forma: una ruta de la carpeta de ese grupo, una foto local o null.
 * Cualquier miembro puede escribir el grupo sin la app: así no se piden fotos de otro grupo ni direcciones raras.
 */
export function ticketValido(x, grupo) {
  if (esLocal(x)) return x;
  const m = typeof x === 'string' ? RUTA.exec(x) : null;
  return m && m[1] === grupo ? x : null;
}

/** Ruta nueva para una foto del grupo. */
export const rutaNueva = (grupo, id) => `${grupo}/${id}.jpg`;

/** Medidas de la foto reducida: el lado mayor como mucho `lado`, sin agrandar nunca. */
export function medidaReducida(ancho, alto, lado) {
  const f = Math.min(1, lado / Math.max(ancho, alto, 1));
  return { ancho: Math.max(1, Math.round(ancho * f)), alto: Math.max(1, Math.round(alto * f)) };
}

/** Cuándo se eliminó el gasto (la última vez), según el historial; null si no consta. */
function eliminadoEl(g, id) {
  let t = null;
  for (const h of g.historial ?? []) if (h.gasto === id && h.tipo === 'borrado' && h.hora) t = Math.max(t ?? 0, Date.parse(h.hora) || 0);
  return t;
}

/**
 * Las rutas que algún gasto necesita: la foto de cada gasto, la de antes de una edición en revisión
 * (por si se vuelve a como estaba) y la de los gastos eliminados hace menos de 30 días.
 */
export function rutasEnUso(g, ahora = Date.now()) {
  const usa = new Set();
  for (const x of g.gastos ?? []) {
    const borrado = x.eliminado ? eliminadoEl(g, x.id) : null;
    if (x.eliminado && borrado != null && ahora - borrado >= DIAS_ELIMINADO * DIA) continue;
    for (const r of [x.ticket, x.revision?.antes?.ticket]) if (esRuta(r)) usa.add(r);
  }
  return usa;
}

/**
 * Las fotos de la carpeta del grupo que ya se pueden borrar: ningún gasto las necesita y llevan más de un día subidas.
 * @param {{ id: string }} g el grupo, con sus gastos e historial
 * @param {{ name: string, created_at?: string }[]} archivos lo que hay en su carpeta (solo el nombre del fichero)
 */
export function sobrantes(g, archivos, ahora = Date.now()) {
  const usa = rutasEnUso(g, ahora);
  return archivos
    .map((a) => ({ ruta: `${g.id}/${a.name}`, creado: Date.parse(a.created_at ?? '') }))
    .filter((a) => esRuta(a.ruta) && !usa.has(a.ruta) && Number.isFinite(a.creado) && ahora - a.creado > HORAS_HUERFANA * 3_600_000)
    .map((a) => a.ruta);
}
