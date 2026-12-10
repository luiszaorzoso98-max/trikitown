// Pestaña Gráficas: tres cifras, quién ha pagado, rosco de categorías y la línea de gasto por día.
import * as A from '../../lib/almacen.js?v=0.7.23';
import { catInfo } from '../../lib/categorias.js?v=0.7.23';
import { diaLargo, diaMini } from '../../lib/fechas.js?v=0.7.23';
import { formato } from '../../domain/dinero.js?v=0.7.23';
import { serieDias } from '../../domain/dias.js?v=0.7.23';
import { esc } from '../../ui/html.js?v=0.7.23';

const ETIQUETAS = 5;  // cuántas fechas caben bajo la línea cuando hay muchos días
const ARRIBA = 6;     // % libre sobre el pico, para que no toque el borde
const pct = (parte, total) => Math.round((parte / (total || 1)) * 100);

/** Rosco de categorías: cada arco es un círculo con el trazo cortado (perímetro 100). El total va en el centro. */
function rosco(g, cats, porCat, total) {
  const hueco = cats.length > 1 ? 0.9 : 0; // separación entre arcos
  let ido = 0;
  const arcos = cats.map((c) => {
    const parte = (porCat[c] / (total || 1)) * 100;
    const largo = Math.max(0.2, parte - hueco);
    const arco = `<circle cx="21" cy="21" r="15.915" style="stroke:var(${catInfo(g, c).c})" stroke-dasharray="${largo.toFixed(2)} ${(100 - largo).toFixed(2)}" stroke-dashoffset="${(25 - ido).toFixed(2)}"/>`;
    ido += parte;
    return arco;
  });
  return `<div class="rosco"><svg viewBox="0 0 42 42" role="img" aria-label="Reparto del gasto por categorías">${arcos.join('')}</svg><div><span class="mut">Total</span><b>${formato(total)}</b></div></div>`;
}

export function tabGraficas(g, k) {
  const n = g.miembros.length || 1;
  const cifras = [['Total', formato(k.total)], ['Por persona', formato(Math.round(k.total / n))], ['Gastos', k.vivos.length]];
  const mayorPago = Math.max(1, ...k.orden.map((id) => k.pagado[id]));
  const pagadores = [...k.orden].sort((a, b) => k.pagado[b] - k.pagado[a]);

  const porCat = {};
  for (const x of k.vivos) porCat[A.catDe(x)] = (porCat[A.catDe(x)] ?? 0) + x.importe;
  const cats = Object.keys(porCat).sort((a, b) => porCat[b] - porCat[a]);

  return `<div class="kpis">${cifras.map(([t, v]) => `<div class="card kpi"><div class="mut">${t}</div><b>${v}</b></div>`).join('')}</div>
    <div class="card aire"><div class="t">Quién ha pagado</div>
      ${pagadores.map((id) => `<div><div class="fila entre peq"><b>${esc(A.quien(g, id))}</b><b>${formato(k.pagado[id])} · ${pct(k.pagado[id], k.total)} %</b></div>
        <div class="track"><i style="--w:${(k.pagado[id] / mayorPago) * 100}%;--c:var(--av-${A.miembro(g, id).color})"></i></div></div>`).join('')}</div>
    <div class="card aire"><div class="t">Gastos por categoría</div>
      ${cats.length ? `${rosco(g, cats, porCat, k.total)}
      <div class="leyenda">${cats.map((c) => `<div><i style="--c:var(${catInfo(g, c).c})"></i>${esc(catInfo(g, c).n)}<span class="mut">${formato(porCat[c])} · ${pct(porCat[c], k.total)} %</span></div>`).join('')}</div>` : '<p class="mut">Aún no hay gastos que repartir en categorías.</p>'}
      <p class="mut">La IA asigna la categoría a partir de la descripción. Puedes corregirla al editar un gasto.</p></div>
    <div class="card aire"><div class="t">Gasto por día</div>
      ${linea(serieDias(k.vivos)) || '<p class="mut">Sin gastos todavía.</p>'}</div>`;
}

// ---------- Gasto por día: una línea que se recorre con el dedo (SPEC 3.8) ----------

/** Posición de un día en el lienzo, en % del ancho y del alto. */
const px = (i, n) => (n > 1 ? (i / (n - 1)) * 100 : 50);
const py = (total, mayor) => ARRIBA + (1 - total / (mayor || 1)) * (100 - ARRIBA);

/** El trazo de la línea: curvas suaves que nunca pasan por encima ni por debajo de sus puntos. */
function trazo(dias, mayor) {
  const n = dias.length;
  const y = (i) => py(dias[i].total, mayor).toFixed(2);
  if (n === 1) return `M0,${y(0)} L100,${y(0)}`;
  let d = `M0,${y(0)}`;
  for (let i = 1; i < n; i++) {
    const medio = ((px(i - 1, n) + px(i, n)) / 2).toFixed(2);
    d += ` C${medio},${y(i - 1)} ${medio},${y(i)} ${px(i, n).toFixed(2)},${y(i)}`;
  }
  return d;
}

/** Qué días llevan fecha debajo: todos si caben, y si no unos pocos repartidos, con el primero y el último. */
function conFecha(n) {
  if (n <= 7) return [...Array(n).keys()];
  return [...new Set(Array.from({ length: ETIQUETAS }, (_, j) => Math.round((j * (n - 1)) / (ETIQUETAS - 1))))];
}

const leido = (d) => `${diaLargo(d.fecha)}, ${formato(d.total)}`;

function linea({ dias, mayor, pico }) {
  const n = dias.length;
  if (!n) return '';
  const camino = trazo(dias, mayor);
  const serie = esc(JSON.stringify(dias.map((d) => [d.fecha, d.total])));
  return `<div class="linea" role="slider" tabindex="0" aria-label="Gasto por día" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${pico}" aria-valuetext="${esc(leido(dias[pico]))}" data-serie="${serie}" data-mayor="${mayor}" style="--x:${px(pico, n)}%;--y:${py(dias[pico].total, mayor)}%">
      <div class="linea-cab"><span class="mut peq" data-dia>${diaLargo(dias[pico].fecha)}</span><b data-total>${formato(dias[pico].total)}</b></div>
      <div class="linea-plano"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="linea-relleno" x1="0" y1="0" x2="0" y2="1"><stop class="r0" offset="0"/><stop class="r1" offset="1"/></linearGradient></defs>
          <path class="area" fill="url(#linea-relleno)" d="${camino} L100,100 L0,100 Z"/><path class="trazo" d="${camino}"/></svg>
        <i class="guia"></i><i class="punto"></i></div>
      <div class="linea-dias" aria-hidden="true">${conFecha(n).map((i) => `<span data-i="${i}" class="${i === pico ? 'on' : ''}" style="--x:${px(i, n)}%">${diaMini(dias[i].fecha)}</span>`).join('')}</div>
    </div>`;
}

/** Selecciona el día `i`: mueve la guía y el punto y cambia la cifra de arriba. */
function elige(el, i) {
  const serie = JSON.parse(el.dataset.serie);
  const n = serie.length;
  i = Math.max(0, Math.min(n - 1, i));
  if (String(i) === el.getAttribute('aria-valuenow')) return;
  const d = { fecha: serie[i][0], total: serie[i][1] };
  el.style.setProperty('--x', `${px(i, n)}%`);
  el.style.setProperty('--y', `${py(d.total, Number(el.dataset.mayor))}%`);
  el.querySelector('[data-dia]').textContent = diaLargo(d.fecha);
  el.querySelector('[data-total]').textContent = formato(d.total);
  el.setAttribute('aria-valuenow', String(i));
  el.setAttribute('aria-valuetext', leido(d));
  for (const s of el.querySelectorAll('.linea-dias span')) s.classList.toggle('on', Number(s.dataset.i) === i);
}

/** El día más cercano al dedo. */
function bajoElDedo(el, ev) {
  const r = el.querySelector('.linea-plano').getBoundingClientRect();
  const n = JSON.parse(el.dataset.serie).length;
  elige(el, Math.round(((ev.clientX - r.left) / (r.width || 1)) * (n - 1)));
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest?.('.linea');
    if (!el) return;
    el.setPointerCapture?.(ev.pointerId);
    bajoElDedo(el, ev);
  });
  // Con el dedo o el ratón pulsado, la guía sigue al puntero aunque se salga de la gráfica.
  document.addEventListener('pointermove', (ev) => {
    const el = ev.target.closest?.('.linea');
    if (el?.hasPointerCapture?.(ev.pointerId)) bajoElDedo(el, ev);
  });
  document.addEventListener('keydown', (ev) => {
    const el = ev.target.closest?.('.linea');
    if (!el) return;
    const ahora = Number(el.getAttribute('aria-valuenow'));
    const a = { ArrowLeft: ahora - 1, ArrowDown: ahora - 1, ArrowRight: ahora + 1, ArrowUp: ahora + 1, Home: 0, End: Infinity }[ev.key];
    if (a === undefined) return;
    ev.preventDefault();
    elige(el, a);
  });
}
