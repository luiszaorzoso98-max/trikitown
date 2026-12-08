// Guía de instalación: la primera vez que se abre la app en el navegador de un móvil enseña a
// ponerla en la pantalla de inicio (SPEC 3.10). En Android usa la ventana de instalar del sistema
// si el navegador la ofrece; en iPhone solo se puede desde el menú Compartir de Safari.
import { esc, icono, I } from '../../ui/html.js';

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
  copiar: 'M9 9h11v11H9zM5 15V4h11',
  marcador: 'M6 4h12v16l-6-4-6 4z',
  pestanas: 'M4 7h12v13H4zM8 4h12v13',
  buscar: 'M11 18a7 7 0 100-14 7 7 0 000 14M20 20l-4-4',
};

/** Pantalla de inicio dibujada: casillas vacías y el icono de TrikiTown que aparece. */
const casa = () => `<div class="g-casa" aria-hidden="true">${'<i></i>'.repeat(7)}<span class="g-app"><img src="iconos/icono-192.png" alt=""><b>TrikiTown</b></span>${'<i></i>'.repeat(4)}</div>`;

const bienvenida = () => `<div class="g-hola" aria-hidden="true">
    <span class="g-icono"><img src="iconos/icono-192.png" alt=""></span>
    <span class="g-burbuja b1"><span class="mut">Cena · Bairro Alto</span><b>60,00 €</b></span>
    <span class="g-burbuja b2"><span class="mut">Tu saldo</span><b class="pos">+12,40 €</b></span>
    <span class="g-burbuja b3"><span class="mut">Ana te debe</span><b>18,00 €</b></span>
  </div>`;

/** Barra del Safari actual (iOS 26 en adelante): atrás, la pastilla con el menú ≡ encendido y la dirección, pestañas. */
const safari = () => `<div class="g-movil" aria-hidden="true"><div class="g-web"><i></i><i></i><i class="corta"></i></div>
    <div class="g-barra"><span>${icono(I.atras)}</span><span class="g-pastilla"><span class="g-foco">${icono(ICONOS.lineas)}</span><span class="g-url">trikitown</span></span><span>${icono(ICONOS.pestanas)}</span></div></div>`;

/** Hoja Compartir abierta con «Ver más»: «Añadir a pantalla de inicio» marcado al final de la lista. */
const menuCompartir = () => `<div class="g-menu" aria-hidden="true">
    <span>Añadir a favoritos ${icono(ICONOS.marcador)}</span><span>Buscar en la página ${icono(ICONOS.buscar)}</span>
    <span class="g-elige">Añadir a pantalla de inicio ${icono(ICONOS.anadir)}</span></div>`;

/** Barra de Chrome con el menú ⋮ encendido. */
const chrome = () => `<div class="g-movil arriba" aria-hidden="true"><div class="g-barra"><span class="g-url">trikitown</span><span class="g-foco">${icono(ICONOS.menu)}</span></div><div class="g-web"><i></i><i></i><i class="corta"></i></div></div>`;

const menuChrome = () => `<div class="g-menu" aria-hidden="true">
    <span>Nueva pestaña</span><span>Historial</span><span class="g-elige">Instalar aplicación ${icono(ICONOS.instalar)}</span><span>Ajustes</span></div>`;

/**
 * Pasos según el móvil. Cada uno: dibujo, título, texto y el botón principal.
 * @param {{ codigo: string|null, manual: boolean, hecha: boolean }} G estado de la guía
 */
function pasos(G) {
  const final = {
    dibujo: casa(),
    titulo: G.hecha ? 'Ya está en tu móvil' : 'Ábrela desde el icono',
    texto: G.codigo
      ? 'Te han invitado a un grupo. Copia el enlace y, al abrir la app desde el icono, pégalo para entrar.'
      : 'A pantalla completa, más rápida y con avisos cuando alguien apunte un gasto.',
    boton: G.codigo ? ['g-copiar', 'Copiar enlace y terminar'] : ['g-fin', 'Entendido'],
  };
  const hola = {
    dibujo: bienvenida(),
    titulo: 'Reparte gastos en tres toques',
    texto: esIOS ? 'Ponla en tu pantalla de inicio y se abrirá como una app más. Son tres pasos.' : 'Instálala en tu móvil y se abrirá como una app más.',
    boton: !esIOS && !G.manual && puedeInstalarYa() ? ['g-instalar', 'Instalar TrikiTown'] : ['g-sigue', 'Empezar'],
  };
  if (G.hecha) return [hola, final];
  if (esIOS) {
    return [
      hola,
      { dibujo: safari(), titulo: 'Abre el menú y toca Compartir', texto: 'Son las tres rayas junto a la dirección, abajo en Safari. En iPhone antiguos, Compartir es el cuadrado con la flecha. Si vienes de WhatsApp, pasa antes a Safari.', boton: ['g-sigue', 'Siguiente'] },
      { dibujo: menuCompartir(), titulo: 'Añadir a pantalla de inicio', texto: 'Si no lo ves, toca Ver más y baja un poco en la lista. Después confirma con Añadir.', boton: ['g-sigue', 'Siguiente'] },
      final,
    ];
  }
  return [
    hola,
    { dibujo: chrome(), titulo: 'Abre el menú', texto: 'Son los tres puntos de arriba a la derecha en Chrome.', boton: ['g-sigue', 'Siguiente'] },
    { dibujo: menuChrome(), titulo: 'Toca Instalar aplicación', texto: 'En algunos móviles pone «Añadir a pantalla de inicio». Confirma con Instalar.', boton: ['g-sigue', 'Siguiente'] },
    final,
  ];
}

/** Número de pasos de la guía con su estado actual. */
export const cuantosPasos = (G) => pasos(G).length;

/**
 * @param {{ paso: number, codigo: string|null, manual: boolean, hecha: boolean }} G
 */
export function pintaGuia(G) {
  const lista = pasos(G);
  return `<div class="g-fondo" aria-hidden="true"><i></i><i></i></div>
    <div class="g-arriba"><div class="wm" aria-hidden="true">Triki<span>Town</span></div><button class="enlace" data-a="g-cerrar">Ahora no</button></div>
    <div class="g-pista">${lista
      .map((p, i) => `<section class="g-paso" data-i="${i}">
        <div class="g-dibujo">${p.dibujo}</div>
        <div class="g-texto"><h1>${esc(p.titulo)}</h1><p>${esc(p.texto)}</p></div></section>`)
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
