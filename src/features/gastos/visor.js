// Visor de la foto del ticket (SPEC 3.4): a pantalla completa, con zoom de dos dedos o doble toque.
// Se cierra con la X, con Escape o deslizando hacia abajo sin zoom. Todo con transform, sin tocar el diseño.
import { esc, icono, I } from '../../ui/html.js?v=0.7.23';

const visor = document.getElementById('visor');
const ZOOM_MAX = 5;
const ZOOM_DOBLE = 2.5;
/** Cuánto hay que bajar la foto, o con qué velocidad (px/ms), para cerrarla. */
const CIERRA_PX = 110;
const CIERRA_V = 0.5;

let abierto = false;
let antesFoco = null;
/** Estado de la foto: escala y desplazamiento. */
let s = 1, x = 0, y = 0;
/** Dedos sobre la foto: id → { x, y }. */
const dedos = new Map();
let pinza = null;
let arrastre = null;
let ultimoToque = 0;

const img = () => visor.querySelector('img');

function pinta(suave = false) {
  const el = img();
  if (!el) return;
  el.classList.toggle('suave', suave);
  el.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
}

/** Que la foto ampliada no se salga dejando hueco. */
function limita() {
  const el = img();
  if (!el) return;
  const mx = Math.max(0, (el.offsetWidth * s - visor.clientWidth) / 2);
  const my = Math.max(0, (el.offsetHeight * s - visor.clientHeight) / 2);
  x = Math.min(mx, Math.max(-mx, x));
  y = Math.min(my, Math.max(-my, y));
}

export const visorAbierto = () => abierto;

/** Abre la foto. `url`: dirección `blob:` o `data:`. */
export function abreVisor(url) {
  antesFoco = document.activeElement;
  s = 1; x = 0; y = 0;
  dedos.clear();
  pinza = arrastre = null;
  visor.innerHTML = `<img src="${esc(url)}" alt="Foto del ticket" draggable="false">
    <button class="round visor-x" data-visor="cerrar" aria-label="Cerrar la foto">${icono(I.quitar)}</button>`;
  visor.style.removeProperty('--baja');
  void visor.offsetWidth; // que la foto parta de su tamaño de entrada
  visor.classList.add('ver');
  abierto = true;
  visor.querySelector('.visor-x').focus({ preventScroll: true });
}

export function cierraVisor() {
  if (!abierto) return;
  abierto = false;
  visor.classList.remove('ver');
  visor.style.removeProperty('--baja');
  antesFoco?.focus?.({ preventScroll: true });
}

visor.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-visor="cerrar"]')) cierraVisor();
});

visor.addEventListener('pointerdown', (ev) => {
  if (!abierto || ev.target.closest('button')) return;
  visor.setPointerCapture(ev.pointerId);
  dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (dedos.size === 2) {
    const [a, b] = [...dedos.values()];
    pinza = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s, x, y, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    arrastre = null;
    visor.style.removeProperty('--baja');
  } else if (dedos.size === 1) {
    arrastre = { x0: ev.clientX, y0: ev.clientY, x, y, t: ev.timeStamp, movido: false };
  }
});

visor.addEventListener('pointermove', (ev) => {
  if (!dedos.has(ev.pointerId)) return;
  dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pinza && dedos.size >= 2) {
    const [a, b] = [...dedos.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    s = Math.min(ZOOM_MAX, Math.max(1, pinza.s * (d / pinza.d)));
    // El punto entre los dos dedos se queda bajo los dedos.
    const r = visor.getBoundingClientRect();
    const cx = pinza.cx - r.left - r.width / 2, cy = pinza.cy - r.top - r.height / 2;
    const f = s / pinza.s;
    x = cx - (cx - pinza.x) * f + ((a.x + b.x) / 2 - pinza.cx);
    y = cy - (cy - pinza.y) * f + ((a.y + b.y) / 2 - pinza.cy);
    limita();
    return pinta();
  }
  if (!arrastre) return;
  const dx = ev.clientX - arrastre.x0, dy = ev.clientY - arrastre.y0;
  if (Math.hypot(dx, dy) > 6) arrastre.movido = true;
  if (s > 1) {
    x = arrastre.x + dx;
    y = arrastre.y + dy;
    limita();
    pinta();
  } else {
    // Sin zoom, la foto baja con el dedo para cerrarla; hacia arriba apenas se mueve.
    visor.classList.add('mueve');
    visor.style.setProperty('--baja', `${dy > 0 ? dy : dy / 4}px`);
  }
});

function suelta(ev) {
  if (!dedos.delete(ev.pointerId)) return;
  if (pinza) {
    if (dedos.size < 2) pinza = null;
    if (s < 1.05) { s = 1; x = 0; y = 0; pinta(true); }
    if (dedos.size === 1) {
      const [p] = [...dedos.values()];
      arrastre = { x0: p.x, y0: p.y, x, y, t: ev.timeStamp, movido: true };
    }
    return;
  }
  const a = arrastre;
  arrastre = null;
  if (!a) return;
  const dy = ev.clientY - a.y0;
  visor.classList.remove('mueve');
  if (s === 1 && a.movido) {
    const v = dy / Math.max(1, ev.timeStamp - a.t);
    if (dy > CIERRA_PX || v > CIERRA_V) return cierraVisor();
    visor.style.removeProperty('--baja');
    return;
  }
  if (a.movido) return;
  // Doble toque: amplía donde se toca o vuelve al tamaño normal.
  if (ev.timeStamp - ultimoToque < 300) {
    ultimoToque = 0;
    if (s > 1) { s = 1; x = 0; y = 0; }
    else {
      const r = visor.getBoundingClientRect();
      s = ZOOM_DOBLE;
      x = -(ev.clientX - r.left - r.width / 2) * (s - 1);
      y = -(ev.clientY - r.top - r.height / 2) * (s - 1);
      limita();
    }
    pinta(true);
  } else ultimoToque = ev.timeStamp;
}
visor.addEventListener('pointerup', suelta);
visor.addEventListener('pointercancel', suelta);
