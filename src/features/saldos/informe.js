// Cerrar Triki e informe (SPEC 3.14): el panel y la tarjeta dibujada como imagen para compartir por WhatsApp.
// Cerrar es simbólico: aquí no se cambia ningún dato. Los cálculos viven en domain/informe.js.
// Colores, tipos y radios salen de tokens.css (se leen en el momento de dibujar).
import * as A from '../../lib/almacen.js?v=0.7.14';
import { CATS } from '../../lib/categorias.js?v=0.7.14';
import { diaLargo, rango } from '../../lib/fechas.js?v=0.7.14';
import { formato } from '../../domain/dinero.js?v=0.7.14';
import { informe, datosDivertidos, textoCartera } from '../../domain/informe.js?v=0.7.14';
import { esc, cuantos } from '../../ui/html.js?v=0.7.14';

const ANCHO = 360;   // ancho de diseño, el de un móvil
const ESCALA = 3;    // la imagen sale a 1080 px de ancho

/** Las cifras del informe del grupo, con la categoría de IA ya resuelta. */
export function informeDe(g) {
  const gastos = A.cuentas(g).vivos.map((x) => ({ ...x, cat: A.catDe(x) }));
  return informe({ miembros: g.miembros, gastos });
}

export function hojaInforme(g) {
  return `<div class="grab"></div><h1>Cerrar Triki</h1>
    <p class="mut peq">El informe de «${esc(g.nombre)}». Compártelo en el grupo y dad el Triki por cerrado: en la app no cambia nada.</p>
    <div class="lienzo"><canvas id="informe" role="img" aria-label="Informe de cierre de ${esc(g.nombre)}"></canvas></div>
    <div class="botones"><button class="btn" data-a="informe-guardar">Guardar imagen</button><button class="btn pri" data-a="informe-compartir">Compartir</button></div>`;
}

/** Nombre del fichero: "triki-lisboa-finde.png". */
export const archivoDe = (g) =>
  `triki-${g.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'informe'}.png`;

// ---------- Dibujo ----------

/** Lee las variables de diseño una vez por dibujo. */
function tokens() {
  const s = getComputedStyle(document.documentElement);
  const v = (n) => s.getPropertyValue(n).trim();
  const px = (n) => parseFloat(v(n));
  return { v, px };
}

/** Parte un texto en líneas que caben en `ancho`. Con `max`, la última acaba en "…". */
function lineas(ctx, texto, ancho, max = Infinity) {
  const out = [];
  let linea = '';
  for (const palabra of texto.split(' ')) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (ctx.measureText(prueba).width <= ancho || !linea) linea = prueba;
    else {
      out.push(linea);
      linea = palabra;
    }
  }
  if (linea) out.push(linea);
  if (out.length > max || ctx.measureText(out[max - 1] ?? '').width > ancho) {
    out.length = Math.min(out.length, max);
    let ultima = out[out.length - 1];
    while (ultima && ctx.measureText(`${ultima}…`).width > ancho) ultima = ultima.slice(0, -1);
    out[out.length - 1] = `${ultima.trimEnd()}…`;
  }
  return out;
}

function caja(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

/** Avatar: círculo del color del miembro con su emoji o su inicial. */
function avatarEn(ctx, t, m, x, y, d) {
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
  ctx.fillStyle = t.v(`--av-${m.color}`);
  ctx.fill();
  ctx.fillStyle = t.v('--tx-on-light');
  ctx.font = `700 ${d * 0.45}px Sora`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(m.avatar || (m.nombre[0] ?? '?').toUpperCase(), x + d / 2, y + d / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/**
 * Dibuja el informe en el lienzo y devuelve la imagen PNG para compartir.
 * @param {HTMLCanvasElement} lienzo
 * @param {any} g el grupo
 * @param {number} i qué combinación de frases
 * @returns {Promise<Blob|null>}
 */
export async function pintaInforme(lienzo, g, i) {
  const inf = informeDe(g);
  if (!inf) return null;
  await Promise.all(['800 30px Sora', '700 30px Sora', '400 15px Inter', '600 15px Inter'].map((f) => document.fonts.load(f)));
  const t = tokens();
  const P = t.px('--pad-screen');
  const GAP = t.px('--gap');
  const R = t.px('--r-card');
  const W = ANCHO - 2 * P;
  const nombre = (id) => A.miembro(g, id).nombre;

  // Se dibuja en un lienzo alto y al final se recorta a la altura que ha hecho falta.
  const borrador = document.createElement('canvas');
  borrador.width = ANCHO * ESCALA;
  borrador.height = 1400 * ESCALA;
  const ctx = borrador.getContext('2d');
  ctx.scale(ESCALA, ESCALA);
  const texto = (s, x, y, fuente, color) => {
    ctx.font = fuente;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  const derecha = (s, x, y, fuente, color) => {
    ctx.textAlign = 'right';
    texto(s, x, y, fuente, color);
    ctx.textAlign = 'left';
  };
  const inter = (peso, tam) => `${peso} ${tam}px Inter`;
  const sora = (peso, tam) => `${peso} ${tam}px Sora`;
  const fs = { body: t.px('--fs-body'), small: t.px('--fs-small'), cap: t.px('--fs-caption'), h1: t.px('--fs-h1'), title: t.px('--fs-title'), big: t.px('--fs-big'), logo: t.px('--fs-logo') };
  const tx = t.v('--tx');
  const mut = t.v('--mut');

  let y = P + fs.logo;
  // Cabecera: el logotipo y qué es esto.
  ctx.font = sora(700, fs.logo);
  ctx.letterSpacing = `${parseFloat(t.v('--ls-logo')) * fs.logo}px`;
  const anchoTriki = ctx.measureText('Triki').width;
  texto('Triki', P, y, sora(700, fs.logo), tx);
  texto('Town', P + anchoTriki, y, sora(700, fs.logo), t.v('--acc'));
  ctx.letterSpacing = '0px';
  derecha('Informe de cierre', ANCHO - P, y - 2, inter(600, fs.cap), mut);

  // El grupo.
  y += GAP;
  ctx.font = sora(800, fs.title + 4);
  for (const l of lineas(ctx, g.nombre, W, 2)) {
    y += fs.title + 10;
    texto(l, P, y, sora(800, fs.title + 4), tx);
  }
  y += fs.small + 10;
  texto(`${rango(inf.desde, inf.hasta)} · ${cuantos(inf.personas, 'persona', 'personas')} · ${cuantos(inf.gastos, 'gasto', 'gastos')}`, P, y, inter(400, fs.small), mut);

  // El total.
  y += GAP;
  const hTotal = 126;
  caja(ctx, P, y, W, hTotal, R, t.v('--card'));
  texto('Nos hemos gastado', P + P, y + P + fs.small, inter(400, fs.small), mut);
  texto(formato(inf.total), P + P, y + P + fs.small + 10 + fs.big * 0.78, sora(700, fs.big), tx);
  texto(`${formato(inf.porPersona)} por persona`, P + P, y + hTotal - P, inter(400, fs.small), mut);
  y += hTotal;

  // En qué se fue: las 3 categorías principales con barra.
  y += GAP + fs.small;
  texto('En qué se fue', P, y, inter(600, fs.small), mut);
  for (const c of inf.categorias) {
    const cat = CATS[c.cat] ?? CATS.otros;
    y += 16 + fs.body;
    texto(cat.n, P, y, inter(600, fs.body), tx);
    derecha(`${c.pct} % · ${formato(c.total)}`, ANCHO - P, y, inter(400, fs.small), mut);
    y += 9;
    caja(ctx, P, y, W, 6, 3, t.v('--line'));
    caja(ctx, P, y, Math.max(6, (W * c.pct) / 100), 6, 3, t.v(cat.c));
    y += 6;
  }

  // El banco y la cartera: cada uno en su tarjeta con su avatar.
  const persona = (titulo, id, linea, color) => {
    const h = 76;
    caja(ctx, P, y, W, h, R, t.v('--card'));
    const d = 42;
    avatarEn(ctx, t, A.miembro(g, id), P + 16, y + (h - d) / 2, d);
    const x = P + 16 + d + 14;
    const cabe = ANCHO - P - 16 - x;
    texto(titulo, x, y + 23, inter(600, fs.cap), color);
    ctx.font = sora(700, fs.h1 - 2);
    texto(lineas(ctx, nombre(id), cabe, 1)[0], x, y + 46, sora(700, fs.h1 - 2), tx);
    ctx.font = inter(400, fs.cap);
    texto(lineas(ctx, linea, cabe, 1)[0], x, y + 64, inter(400, fs.cap), mut);
    y += h;
  };
  y += GAP + 4;
  persona('🏦 El banco del grupo', inf.banco.id, `Ha puesto ${formato(inf.banco.total)} en ${cuantos(inf.banco.veces, 'gasto', 'gastos')}`, t.v('--pos'));
  if (inf.cartera) {
    y += 10;
    persona('👛 La cartera se quedó en el hotel', inf.cartera.id, textoCartera(inf.cartera), t.v('--neg'));
  }

  // Datos con gracia.
  y += GAP + fs.small + 4;
  texto('Lo que no sale en los saldos', P, y, inter(600, fs.small), mut);
  const fuente = inter(400, fs.small + 1);
  ctx.font = fuente;
  for (const d of datosDivertidos(inf, { nombre, categoria: (c) => (CATS[c] ?? CATS.otros).n, dia: diaLargo }, i)) {
    y += 8;
    for (const l of lineas(ctx, d, W)) {
      y += fs.small + 7;
      texto(l, P, y, fuente, tx);
    }
  }

  // Pie.
  y += GAP + 4;
  caja(ctx, P, y, W, 1, 0, t.v('--line'));
  y += GAP + 6;
  texto('✓ Triki cerrado', P, y, inter(600, fs.small), t.v('--pos'));
  derecha('Hecho con TrikiTown', ANCHO - P, y, inter(400, fs.small), mut);
  y += P;

  // Fondo y recorte: el fondo va detrás de lo dibujado, con la luz ambiente de la app.
  lienzo.width = ANCHO * ESCALA;
  lienzo.height = Math.ceil(y) * ESCALA;
  const fin = lienzo.getContext('2d');
  fin.fillStyle = t.v('--bg');
  fin.fillRect(0, 0, lienzo.width, lienzo.height);
  for (const [cx, color] of [[0, t.v('--ambient-a')], [lienzo.width, t.v('--ambient-b')]]) {
    const luz = fin.createRadialGradient(cx, 0, 0, cx, 0, lienzo.width * 0.9);
    luz.addColorStop(0, color);
    luz.addColorStop(1, 'transparent');
    fin.fillStyle = luz;
    fin.fillRect(0, 0, lienzo.width, lienzo.height);
  }
  fin.drawImage(borrador, 0, 0);
  return new Promise((ok) => lienzo.toBlob(ok, 'image/png'));
}
