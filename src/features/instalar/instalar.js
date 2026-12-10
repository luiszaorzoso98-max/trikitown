// Guía de instalación: la primera vez que se abre la app en el navegador de un móvil enseña a
// ponerla en la pantalla de inicio (SPEC 3.10). En Android usa la ventana de instalar del sistema
// si el navegador la ofrece; en iPhone solo se puede desde el menú Compartir de Safari.
import { esc, icono, I } from '../../ui/html.js?v=0.7.23';

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const esAndroid = /Android/.test(ua);
// El iPad se presenta como un Mac con pantalla táctil.
export const esIOS = !esAndroid && (/iPhone|iPad|iPod/.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const enMovil = esIOS || esAndroid;
/** ¿Se está usando la app instalada (abierta desde el icono)? */
export const instalada = () => typeof matchMedia !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);

// Chrome en Android avisa de que la app se puede instalar: se guarda el aviso para lanzarlo con nuestro botón.
/** @type {any} */
let ventanaInstalar = null;
if (typeof addEventListener !== 'undefined') {
  addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    ventanaInstalar = ev;
  });
}
export const puedeInstalarYa = () => !!ventanaInstalar;

/** Abre la ventana de instalar del sistema. Devuelve true si la persona la ha aceptado. */
export async function instalaYa() {
  if (!ventanaInstalar) return false;
  const v = ventanaInstalar;
  ventanaInstalar = null; // solo se puede usar una vez
  v.prompt();
  const { outcome } = await v.userChoice;
  return outcome === 'accepted';
}

const ICONOS = {
  compartir: 'M12 15V4M8 8l4-4 4 4M6 11H5v9h14v-9h-1',
  anadir: 'M4 4h16v16H4zM12 8v8M8 12h8',
  menu: 'M12 5v.01M12 12v.01M12 19v.01',
  lineas: 'M5 7h14M5 12h14M5 17h14',
  instalar: 'M12 4v11M8 11l4 4 4-4M5 20h14',
  flecha: 'M6 9l6 6 6-6',
};

/** Pantalla de inicio dibujada: casillas vacías y el icono de TrikiTown que aparece. */
const casa = () => `<div class="g-casa" aria-hidden="true">${'<i></i>'.repeat(7)}<span class="g-app"><img src="iconos/icono-192.png" alt=""><b>TrikiTown</b></span>${'<i></i>'.repeat(4)}</div>`;

const bienvenida = () => `<div class="g-hola" aria-hidden="true">
    <span class="g-icono"><img src="iconos/icono-192.png" alt=""></span>
    <span class="g-burbuja b1"><span class="mut">Cena · Bairro Alto</span><b>60,00 €</b></span>
    <span class="g-burbuja b2"><span class="mut">Tu saldo</span><b class="pos">+12,40 €</b></span>
    <span class="g-burbuja b3"><span class="mut">Ana te debe</span><b>18,00 €</b></span>
  </div>`;

// Navegador en el que se está: decide la pestaña que sale marcada. Chrome en iPhone se presenta como CriOS.
const enChromeIOS = esIOS && /CriOS/.test(ua);
/** Dentro de otra app (Instagram, Facebook, Google…): desde ahí no se puede añadir a la pantalla de inicio. */
export const enOtraApp = /Instagram|FBAN|FBAV|Line\/|GSA\//.test(ua);
/** @returns {'safari'|'chrome'|'android'} */
export const navInicial = () => (esAndroid ? 'android' : enChromeIOS ? 'chrome' : 'safari');
const NAVS = [['safari', 'Safari'], ['chrome', 'Chrome'], ['android', 'Android']];

// Dibujos pequeños de cada paso: solo la parte del navegador que hay que tocar, marcada.
const foco = (d) => `<span class="g-foco">${icono(d)}</span>`;
const miniBarra = (izq, der) => `<span class="g-mini"><span class="g-mbarra">${izq}${der}</span></span>`;
const miniMenu = (otra, elige) => `<span class="g-mini"><span class="g-mmenu"><span>${otra}</span><span class="g-elige">${elige}</span></span></span>`;
const miniConfirma = (boton) => `<span class="g-mini"><span class="g-mcab"><span>Cancelar</span><span class="g-elige">${boton}</span></span><span class="g-mapp"><img src="iconos/icono-192.png" alt=""><span>TrikiTown</span></span></span>`;

/** Los tres pasos de cada navegador: dibujo, título y texto. */
const INSTRUCCIONES = {
  safari: [
    [miniBarra(foco(ICONOS.lineas), '<span class="g-url">trikitown</span>'), 'Toca ≡', 'Junto a la dirección. En iPhone antiguos, ve al 2.'],
    [miniMenu('Favoritos', `Compartir ${icono(ICONOS.compartir)}`), 'Toca Compartir', 'En el menú que se abre.'],
    [miniMenu('Copiar', `Ver más ${icono(ICONOS.flecha)}`), 'Toca Ver más', 'La flechita: enseña más opciones.'],
    [miniMenu('Copiar', `Añadir a inicio ${icono(ICONOS.anadir)}`), 'Añadir a pantalla de inicio', 'Baja si no lo ves y confirma.'],
  ],
  chrome: [
    [miniBarra('<span class="g-url">trikitown</span>', foco(ICONOS.compartir)), 'Toca Compartir', 'El cuadrado con la flecha, en la barra de la dirección.'],
    [miniMenu('Copiar', `Añadir a inicio ${icono(ICONOS.anadir)}`), 'Añadir a pantalla de inicio', 'Si no lo ves, toca Ver más y baja un poco.'],
    [miniConfirma('Añadir'), 'Confirma con Añadir', 'Arriba a la derecha. Ya tienes el icono.'],
  ],
  android: [
    [miniBarra('<span class="g-url">trikitown</span>', foco(ICONOS.menu)), 'Toca ⋮', 'Los tres puntos, arriba a la derecha en Chrome.'],
    [miniMenu('Historial', `Instalar app ${icono(ICONOS.instalar)}`), 'Instalar aplicación', 'En algunos móviles pone «Añadir a pantalla de inicio».'],
    [miniConfirma('Instalar'), 'Confirma con Instalar', 'Ya tienes el icono en tu móvil.'],
  ],
};

/**
 * Pestañas y los tres pasos del navegador elegido, todos a la vista (SPEC 3.10).
 * @param {{ nav: 'safari'|'chrome'|'android' }} G
 */
export function pintaUna(G) {
  const fuera = G.nav === 'safari' ? 'Safari' : 'Chrome';
  return `<h1>Instálala en ${INSTRUCCIONES[G.nav].length} pasos</h1>
    <div class="g-navs" role="tablist" aria-label="Navegador">${NAVS.map(([v, n]) => `<button class="chip t44${v === G.nav ? ' on' : ''}" role="tab" aria-selected="${v === G.nav}" data-a="g-nav" data-v="${v}">${n}</button>`).join('')}</div>
    <ol class="g-lista">${INSTRUCCIONES[G.nav].map(([dibujo, t, p], i) => `<li><span class="g-num">${i + 1}</span><div><b>${esc(t)}</b><p>${esc(p)}</p></div><span aria-hidden="true">${dibujo}</span></li>`).join('')}</ol>
    <p class="${enOtraApp ? 'g-ojo' : 'g-nota'}">${enOtraApp ? `Estás dentro de otra app. Abre este enlace en ${fuera} para poder añadirla.` : `¿La abriste desde WhatsApp o Instagram? Ábrela antes en ${fuera}.`}</p>`;
}

/**
 * Pasos de la guía: bienvenida, la pantalla con los tres pasos y el final.
 * @param {{ codigo: string|null, manual: boolean, hecha: boolean, nav: 'safari'|'chrome'|'android' }} G estado de la guía
 */
function pasos(G) {
  const final = {
    dibujo: casa(),
    titulo: G.hecha ? 'Ya está en tu móvil' : 'Ábrela desde el icono',
    texto: G.codigo
      ? 'Te han invitado a un grupo. Copia el enlace y, al abrir la app desde el icono, pégalo en Unirme con enlace.'
      : 'A pantalla completa, más rápida y con avisos cuando alguien añada un gasto.',
    boton: G.codigo ? ['g-copiar', 'Copiar enlace y terminar'] : ['g-fin', 'Entendido'],
  };
  const hola = {
    dibujo: bienvenida(),
    titulo: 'Reparte gastos en tres toques',
    texto: esIOS ? 'Ponla en tu pantalla de inicio y se abrirá como una app más.' : 'Instálala en tu móvil y se abrirá como una app más.',
    boton: !esIOS && !G.manual && puedeInstalarYa() ? ['g-instalar', 'Instalar TrikiTown'] : ['g-sigue', 'Ver los pasos'],
  };
  if (G.hecha) return [hola, final];
  const una = { una: true, boton: ['g-sigue', 'Ya la he añadido'] };
  return [hola, una, final];
}

/** Número de pasos de la guía con su estado actual. */
export const cuantosPasos = (G) => pasos(G).length;

/**
 * @param {{ paso: number, codigo: string|null, manual: boolean, hecha: boolean, nav: 'safari'|'chrome'|'android' }} G
 */
export function pintaGuia(G) {
  const lista = pasos(G);
  return `<div class="g-fondo" aria-hidden="true"><i></i><i></i></div>
    <div class="g-arriba"><div class="wm" aria-hidden="true">Triki<span>Town</span></div><button class="enlace" data-a="g-cerrar">Ahora no</button></div>
    <div class="g-pista">${lista
      .map((p, i) => (p.una
        ? `<section class="g-paso g-una" data-i="${i}"><div class="g-una-c">${pintaUna(G)}</div></section>`
        : `<section class="g-paso" data-i="${i}">
        <div class="g-dibujo">${p.dibujo}</div>
        <div class="g-texto"><h1>${esc(p.titulo)}</h1><p>${esc(p.texto)}</p></div></section>`))
      .join('')}</div>
    <div class="g-pie"></div>`;
}

/** Pie de la guía para el paso actual: puntos, botón principal y "Atrás". Cambia sin repintar los pasos. */
export function pieGuia(G) {
  const lista = pasos(G);
  const paso = Math.min(G.paso, lista.length - 1);
  const [accion, texto] = lista[paso].boton;
  const otra = paso > 0
    ? '<button class="enlace" data-a="g-atras">Atrás</button>'
    : !esIOS && puedeInstalarYa() && !G.manual ? '<button class="enlace" data-a="g-manual">Prefiero hacerlo a mano</button>' : '<span class="g-hueco"></span>';
  return `<div class="g-puntos" role="img" aria-label="Paso ${paso + 1} de ${lista.length}">${lista.map((_, i) => `<i class="${i === paso ? 'on' : ''}"></i>`).join('')}</div>
      <button class="btn pri alto" data-a="${accion}">${esc(texto)}</button>
      ${otra}`;
}
