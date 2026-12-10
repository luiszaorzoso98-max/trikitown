// TrikiTown: arranque, navegación entre pantallas, paneles, avisos, gestos y acciones.
// Las pantallas se pintan como HTML en src/features; aquí se decide qué pasa al tocar.
import * as A from './lib/almacen.js?v=0.7.23';
import { formato, aCentimos, aTeclado } from './domain/dinero.js?v=0.7.23';
import { esc } from './ui/html.js?v=0.7.23';
import { pintaInicio, botonTema, hojaDeudas, hojaNuevoGrupo, hojaUnirme } from './features/grupos/inicio.js?v=0.7.23';
import { pintaGrupo, hojaOpciones } from './features/grupos/grupo.js?v=0.7.23';
import { listaGastos } from './features/gastos/lista.js?v=0.7.23';
import { hojaGasto, hojaDetalle, hojaEliminar, repartoTexto, importeHtml, cuadreDe, textoCuadre, autoDe, partesTexto, botonCategoria, botonFoto, propiasDe } from './features/gastos/hojas.js?v=0.7.23';
import { buscaOAnade } from './domain/propias.js?v=0.7.23';
import { CATS } from './lib/categorias.js?v=0.7.23';
import { abreVisor, cierraVisor, visorAbierto } from './features/gastos/visor.js?v=0.7.23';
import * as T from './lib/tickets.js?v=0.7.23';
import { selectorAvatar, categoriaDe } from './lib/avatares.js?v=0.7.23';
import { pintaPersona } from './features/personas/ficha.js?v=0.7.23';
import { hojaInvitar, pintaQuien, enlaceDe, mensajeDe, codigoDe } from './features/invitar/invitar.js?v=0.7.23';
import { pintaAcceso, montaGoogle } from './features/acceso/acceso.js?v=0.7.23';
import { pintaAjustes, hojaBorrarDatos, hojaAvisos, VERSION } from './features/ajustes/ajustes.js?v=0.7.23';
import * as Av from './lib/avisos.js?v=0.7.23';
import { intro } from './features/intro/intro.js?v=0.7.23';
import { hojaPagar } from './features/saldos/saldos.js?v=0.7.23';
import { hojaInforme, pintaInforme, archivoDe } from './features/saldos/informe.js?v=0.7.23';
import { recordatorio, otraFrase } from './domain/recordatorio.js?v=0.7.23';
import * as N from './lib/nube.js?v=0.7.23';
import * as U from './lib/uso.js?v=0.7.23';
import { pintaGuia, pieGuia, pintaUna, navInicial, cuantosPasos, instalaYa, enMovil, instalada } from './features/instalar/instalar.js?v=0.7.23';

const $ = (s) => document.querySelector(s);
const app = $('#app');
const hoja = $('#hoja');
const avisoEl = $('#aviso');
const guia = $('#guia');
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
const css = getComputedStyle(document.documentElement);
const T_CUENTA = parseFloat(css.getPropertyValue('--t-count')) || 650;
const T_PISTA = parseFloat(css.getPropertyValue('--t-pista')) || 1100;
const AVISO_CON_DESHACER = 4500;
const AVISO_CORTO = 1900;
const UMBRAL_GESTO = 80;
const TOPE_GESTO = 110; // a partir de aquí la fila cede cada vez menos
const PESTANAS = ['gastos', 'saldos', 'graficas', 'actividad'];

// Dónde está la persona. Niveles: Inicio (0) → Grupo, Acceso o ¿Quién eres? (1) → Ficha de persona (2).
const V = { vista: 'inicio', gid: null, pestana: 'gastos', q: '', persona: null, codigo: null };
const NIVEL = { inicio: 0, grupo: 1, acceso: 1, quien: 1, persona: 2, ajustes: 3 };
/** Qué pantalla queda detrás de la actual. A Ajustes se llega desde Inicio o desde un grupo; a Acceso, desde Inicio, un grupo o Ajustes. */
const padre = () => ({ grupo: 'inicio', quien: 'inicio', persona: 'grupo', ajustes: V.desde ?? 'inicio', acceso: V.desdeAcceso ?? 'inicio' }[V.vista] ?? null);
let profundidad = 0; // pasos hacia delante en el historial del navegador, para saber si "volver" puede usarlo

let F = null; // formulario de gasto abierto
let G = null; // formulario de grupo nuevo
let AV = null; // avatar que se está eligiendo: al crear un grupo, al unirse, desde la ficha o en ajustes
/** Pantalla de acceso. `primera`: la de bienvenida, la primera vez (SPEC 7); `despues`: enlace de invitación al que seguir. */
let C = { modo: 'entrar', correo: '', primera: false, despues: null };
let buscando = null; // código de enlace que se está pidiendo al servidor
let ocupado = false; // hay una petición de cuenta en curso: no se lanza otra
let GU = null; // guía de instalación abierta: { paso, codigo, manual, hecha }
let ultimaFrase = null; // frase del último recordatorio por WhatsApp, para no repetirla
let vecesInforme = Math.floor(Math.random() * 3); // cada vez que se abre el informe salen otras frases (SPEC 3.14)
/** @type {File|null} la imagen del informe abierto, lista antes del toque para que compartir no pierda el gesto en iOS */
let informeArchivo = null;
const avatarNuevo = (donde, avatar = null) => ({ donde, avatar, cat: categoriaDe(avatar), abierto: donde === 'ficha', nombre: '' });

const grupoActual = () => (V.gid ? A.grupo(V.gid) : null);
const enEjemplo = () => (V.vista === 'grupo' || V.vista === 'persona') && A.esEjemplo(grupoActual());

// ---------- Respuesta háptica ----------

// Android vibra con la API estándar. Safari en iPhone no la tiene, pero da un toque háptico al
// cambiar un interruptor (<input type="checkbox" switch>): se pulsa uno invisible.
function haptico() {
  if (A.ajuste('vibra') === false) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return; // solo tras un toque real
  if (navigator.vibrate) return void navigator.vibrate(8);
  const etiqueta = document.createElement('label');
  etiqueta.hidden = true;
  const interruptor = document.createElement('input');
  interruptor.type = 'checkbox';
  interruptor.setAttribute('switch', '');
  etiqueta.append(interruptor);
  document.head.append(etiqueta);
  etiqueta.click();
  etiqueta.remove();
}

// ---------- Alto visible ----------

// Con el teclado del iPhone abierto, la app ocupa solo lo que se ve: los paneles quedan encima
// del teclado en vez de irse bajo la barra de estado.
const vista = window.visualViewport;
function ajustaAlto() {
  if (vista.scale > 1.01) return; // con zoom de pellizco no se toca nada
  // Sin un campo activo, nada justifica que la página siga desplazada. El teclado la sube y, en la app
  // instalada, iOS a veces no la devuelve: la cabecera se queda bajo la barra de estado y los toques caen
  // más abajo de donde se ve cada cosa.
  const enCampo = document.activeElement?.matches?.('input, textarea, select, [contenteditable]');
  if (!enCampo && (scrollY || vista.offsetTop)) scrollTo(0, 0);
  const raiz = document.documentElement.style;
  raiz.setProperty('--alto', `${vista.height}px`);
  raiz.setProperty('--arriba', `${vista.offsetTop}px`);
  if (document.activeElement?.matches?.('input')) document.activeElement.scrollIntoView({ block: 'nearest' });
}
if (vista) {
  vista.addEventListener('resize', ajustaAlto);
  vista.addEventListener('scroll', ajustaAlto);
  // Al cerrar el teclado o volver a la app, se recoloca cuando iOS ha terminado de mover la vista.
  addEventListener('focusout', () => setTimeout(ajustaAlto, 80));
  addEventListener('pageshow', ajustaAlto);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ajustaAlto(); });
  ajustaAlto();
}

// ---------- Pintar ----------

function pinta(nombre) {
  const g = grupoActual();
  if (nombre === 'inicio') return pintaInicio();
  if (nombre === 'acceso') return pintaAcceso(C);
  if (nombre === 'ajustes') {
    if (AV?.donde !== 'ajustes') AV = { ...avatarNuevo('ajustes', A.ajuste('miAvatar') ?? null), nombre: A.ajuste('miNombre') ?? '' };
    return pintaAjustes(AV);
  }
  if (nombre === 'quien') {
    if (AV?.donde !== 'quien') AV = { ...avatarNuevo('quien', A.ajuste('miAvatar') ?? null), nombre: A.ajuste('miNombre') ?? '' };
    return pintaQuien(V.codigo ? A.porCodigo(V.codigo) : null, AV, buscando === V.codigo);
  }
  if (!g) return '';
  const k = A.cuentas(g);
  return nombre === 'grupo' ? pintaGrupo(g, k, V) : pintaPersona(g, k, V);
}

/** Repinta la pantalla actual (y la que queda detrás). Con `anim`, lanza las animaciones de entrada. */
function refresca(anim = false) {
  const g = grupoActual();
  if ((V.vista === 'grupo' || V.vista === 'persona') && (!g || !g.yo)) V.vista = 'inicio';
  if (padre() === 'grupo' && !g?.yo) V.desde = V.desdeAcceso = null;
  // Detrás quedan la pantalla de la que se viene y las anteriores a esa.
  const detrasDe = new Set();
  for (let p = padre(), vista = V.vista; p; ) {
    detrasDe.add(p);
    vista = p;
    p = { grupo: 'inicio', persona: 'grupo', ajustes: V.desde ?? 'inicio' }[vista] ?? null;
  }
  for (const nombre of Object.keys(NIVEL)) {
    const el = $(`#v-${nombre}`);
    const actual = nombre === V.vista;
    const detras = !actual && detrasDe.has(nombre);
    if (actual || detras) {
      const arriba = el.querySelector('.scroll')?.scrollTop ?? 0;
      el.innerHTML = pinta(nombre);
      const sc = el.querySelector('.scroll');
      if (sc && !(anim && actual)) sc.scrollTop = arriba;
    }
    // `anim` puede ser 'der' o 'izq': cambio de pestaña, el contenido entra desde ese lado.
    el.className = `view${actual ? ' on' : detras ? ' back' : ''}${anim && actual ? ` enter${typeof anim === 'string' ? ` cambio ${anim}` : ''}` : ''}`;
    el.inert = !actual || app.classList.contains('hoja');
  }
  if (anim) {
    app.classList.remove('nav-compacta'); // al navegar o cambiar de pestaña, la barra vuelve a su tamaño
    ultimoScroll = 0;
  }
  if (anim) cuenta($(`#v-${V.vista}`));
  revelaAlDeslizar($(`#v-${V.vista}`), anim);
  // Una pantalla del grupo de ejemplo no se cuenta: queda como pantalla sin nombre.
  U.pantalla(enEjemplo() ? '' : V.vista === 'grupo' ? V.pestana : V.vista === 'persona' ? 'ficha' : V.vista);
  ensenaPistas();
  if (V.vista === 'grupo') T.limpia(grupoActual()); // fotos de tickets que ya no usa nadie, una vez al día
  if (V.vista === 'acceso') montaGoogle($('#g-boton'), (token, nonce) => conCuenta(() => N.entraGoogleToken(token, nonce), () => U.anota('cuenta', '', 'google')));
}

/** La cifra principal cuenta desde cero al entrar en la pantalla. */
function cuenta(raiz) {
  if (sinMovimiento.matches) return;
  for (const el of raiz.querySelectorAll('[data-count]')) {
    const fin = Number(el.dataset.count);
    const t0 = performance.now();
    const paso = (t) => {
      const q = Math.min(1, Math.max(0, (t - t0) / T_CUENTA));
      el.textContent = (el.dataset.signo ?? '') + formato(Math.round(fin * (1 - (1 - q) ** 3)));
      if (q < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
}

/** Prueba (SPEC 3.16): las filas de gastos y las barras que no se ven al entrar aparecen al llegar
 *  a la pantalla, una sola vez. Las que ya se ven entran con la animación de siempre. */
let observaRevela = null;
let revelados = new Set(); // filas y barras que ya han aparecido en esta visita a la pantalla
let pantallaRevela = '';
function revelaAlDeslizar(raiz, anim) {
  observaRevela?.disconnect();
  const pantalla = `${V.vista}/${V.gid}/${V.pestana}/${V.persona ?? ''}`;
  // Al llegar a una pantalla se empieza de cero. Un repintado sin navegar (sincronización, guardar,
  // deshacer) conserva lo ya visto: si no, las filas de más abajo dejarían de aparecer al deslizar.
  const nueva = Boolean(anim) || pantalla !== pantallaRevela;
  if (nueva) revelados = new Set();
  pantallaRevela = pantalla;
  if (sinMovimiento.matches || !('IntersectionObserver' in window)) return;
  const sc = raiz.querySelector('.scroll');
  if (!sc) return;
  // Por encima de la barra de pestañas, que flota sobre la lista: lo que aparece detrás de ella no se ve.
  const fondo = sc.getBoundingClientRect().bottom; // el borde de la lista, no el de la ventana: Safari mide distinto
  const barra = raiz.querySelector('.nav')?.getBoundingClientRect();
  const abajo = barra?.height ? Math.min(fondo, barra.top) : fondo;
  const piezas = [];
  sc.querySelectorAll('.card > .sw, .track').forEach((el, i) => {
    const clave = el.querySelector('[data-v]')?.dataset.v ?? `#${i}`;
    el.dataset.clave = clave;
    if (revelados.has(clave)) return;
    if (el.getBoundingClientRect().top > abajo) return piezas.push(el);
    revelados.add(clave);
    // Aparece a la vista sin haber navegado: es un gasto nuevo (tuyo o de otra persona). Entra igual.
    if (!nueva) el.classList.add('visto');
  });
  if (!piezas.length) return;
  observaRevela = new IntersectionObserver((entradas) => {
    let n = 0;
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      observaRevela.unobserve(e.target);
      revelados.add(e.target.dataset.clave);
      e.target.style.setProperty('--orden', String(n++)); // las que llegan juntas, una detrás de otra
      e.target.classList.replace('por-ver', 'visto');
    }
  }, { root: sc, rootMargin: `0px 0px -${Math.round(fondo - abajo + 12)}px 0px` });
  for (const el of piezas) {
    el.classList.add('por-ver');
    observaRevela.observe(el);
  }
}

// ---------- Pistas de los gestos de deslizar ----------

// SPEC 3.1 y 3.4: una vez por apertura de la app, como mucho PISTAS_MAX veces, hasta que la persona hace el gesto.
// La fila o la tarjeta se aparta solo lo justo para leer la palabra que espera detrás, y vuelve.
const PISTAS_MAX = 3;
const CURVA_PISTA = 'cubic-bezier(.77, 0, .175, 1)';
const tocaPista = (hecho, veces, enEstaApertura) => !enEstaApertura && !sinMovimiento.matches && !A.ajuste(hecho) && (A.ajuste(veces) ?? 0) < PISTAS_MAX;
const tapada = () => document.getElementById('intro') || app.classList.contains('hoja') || GU || document.visibilityState !== 'visible';
/** Lo que se aparta para dejar ver la palabra: desde su borde (izquierdo o derecho) hasta el final de la palabra, y un poco de aire. */
function asoma(hint) {
  if (!hint) return '60px';
  const c = hint.parentElement.getBoundingClientRect();
  const h = hint.getBoundingClientRect();
  return `${Math.round((hint.classList.contains('hl') ? h.right - c.left : c.right - h.left) + 10)}px`;
}

/** La ayuda del gesto de la pantalla que se ve, si toca. Se llama al pintar y al quitarse lo que la tapaba. */
function ensenaPistas() {
  if (V.vista === 'inicio') ensenaArchivar();
  else if (V.vista === 'grupo' && V.pestana === 'gastos') ensenaGesto();
}

let pista = null;
let pistaGastosVista = false;
function ensenaGesto() {
  if (pista || !tocaPista('gestoVisto', 'pistasGesto', pistaGastosVista)) return;
  pista = setTimeout(() => {
    const fila = $('#v-grupo.on .sw .row');
    if (!fila || tapada()) return void (pista = null);
    const sw = fila.parentElement;
    const ida = (dx) => ({ transform: `translateX(${dx})`, easing: CURVA_PISTA });
    const vuelta = { transform: 'translateX(0)', easing: CURVA_PISTA };
    const izq = ida(`-${asoma(sw.querySelector('.hr'))}`); // enseña "Eliminar"
    const der = ida(asoma(sw.querySelector('.hl'))); // enseña "Editar"
    const a = fila.animate([vuelta, { ...izq, offset: 0.22 }, { ...izq, offset: 0.36 }, { ...vuelta, offset: 0.5 }, { ...der, offset: 0.72 }, { ...der, offset: 0.86 }, vuelta], { duration: 2 * T_PISTA });
    const corta = () => a.cancel();
    document.addEventListener('pointerdown', corta, { once: true });
    a.onfinish = () => {
      document.removeEventListener('pointerdown', corta);
      pistaGastosVista = true;
      pista = null;
      A.ponAjuste('pistasGesto', (A.ajuste('pistasGesto') ?? 0) + 1);
    };
    a.oncancel = () => (pista = null);
  }, T_CUENTA);
}

// En Inicio, la primera tarjeta activa enseña "Archivar" y, si hay archivados, la primera archivada enseña "Desarchivar".
let pistaInicio = null;
let pistaInicioVista = false;
function ensenaArchivar() {
  if (pistaInicio || !tocaPista('archivarHecho', 'pistasArchivar', pistaInicioVista)) return;
  const primeras = () => [
    document.querySelector('#v-inicio.on .tarjeta.desliza > .grupo:not(.archivado)'),
    document.querySelector('#v-inicio.on .tarjeta.desliza > .grupo.archivado'),
  ].filter(Boolean);
  if (!primeras().length) return;
  pistaInicio = setTimeout(() => {
    const tarjetas = primeras();
    // Si algo las tapa (la animación de entrada, un panel, la guía), se deja para cuando se vean.
    if (!tarjetas.length || tapada()) return void (pistaInicio = null);
    const quieta = { transform: 'translateX(0)', easing: CURVA_PISTA };
    const anims = tarjetas.map((tarjeta, i) => {
      tarjeta.parentElement.classList.add('mueve');
      const fuera = { transform: `translateX(-${asoma(tarjeta.parentElement.querySelector('.hint'))})`, easing: CURVA_PISTA };
      return tarjeta.animate([quieta, { ...fuera, offset: 0.4 }, { ...fuera, offset: 0.65 }, quieta], { duration: T_PISTA, delay: i * T_PISTA * 0.2 });
    });
    const fin = () => tarjetas.forEach((t) => t.parentElement?.classList.remove('mueve'));
    const corta = () => anims.forEach((a) => a.cancel());
    document.addEventListener('pointerdown', corta, { once: true });
    Promise.all(anims.map((a) => a.finished)).then(() => {
      fin();
      document.removeEventListener('pointerdown', corta);
      pistaInicioVista = true;
      pistaInicio = null;
      A.ponAjuste('pistasArchivar', (A.ajuste('pistasArchivar') ?? 0) + 1);
    }, () => {
      fin();
      pistaInicio = null;
    });
  }, T_CUENTA);
}

// ---------- Guía de instalación ----------

function abreGuia(codigo = null) {
  GU = { paso: 0, codigo, manual: false, hecha: false, nav: navInicial() };
  pintaLaGuia();
  guia.classList.add('ver');
  guia.focus({ preventScroll: true });
}

function pintaLaGuia() {
  guia.innerHTML = pintaGuia(GU);
  ponPasoGuia();
}

/** Cambia de paso sin repintar: la pista se desliza y los dibujos del paso nuevo arrancan. */
function ponPasoGuia() {
  GU.paso = Math.max(0, Math.min(GU.paso, cuantosPasos(GU) - 1));
  guia.querySelector('.g-pista').style.setProperty('--p', GU.paso);
  for (const s of guia.querySelectorAll('.g-paso')) {
    const on = Number(s.dataset.i) === GU.paso;
    s.classList.toggle('on', on);
    s.inert = !on;
    s.setAttribute('aria-hidden', String(!on));
  }
  guia.querySelector('.g-pie').innerHTML = pieGuia(GU);
}

function cierraGuia() {
  A.ponAjuste('guiaVista', true);
  guia.classList.remove('ver');
  GU = null;
  ensenaPistas(); // la guía tapaba la pantalla: la ayuda del gesto sale ahora
}

// Deslizar la guía con el dedo: sigue 1:1, cede en los extremos y al soltar decide por distancia o velocidad.
let arrastreGuia = null;
guia.addEventListener('pointerdown', (ev) => {
  if (!GU || !ev.target.closest('.g-pista')) return;
  arrastreGuia = { x: ev.clientX, y: ev.clientY, dx: 0, t: ev.timeStamp, v: 0, activo: false };
});
guia.addEventListener('pointermove', (ev) => {
  const d = arrastreGuia;
  if (!d) return;
  const dx = ev.clientX - d.x;
  if (!d.activo) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(ev.clientY - d.y)) d.activo = true;
    else return;
  }
  const fin = (dx > 0 && GU.paso === 0) || (dx < 0 && GU.paso === cuantosPasos(GU) - 1);
  const mueve = fin ? dx / 3 : dx;
  const dt = ev.timeStamp - d.t;
  if (dt > 0) d.v = (mueve - d.dx) / dt;
  d.dx = mueve;
  d.t = ev.timeStamp;
  const pista = guia.querySelector('.g-pista');
  pista.style.transition = 'none';
  pista.style.transform = `translateX(calc(-100% * ${GU.paso} + ${mueve}px))`;
});
function sueltaGuia() {
  const d = arrastreGuia;
  arrastreGuia = null;
  if (!d?.activo || !GU) return;
  reciénDeslizado = true;
  setTimeout(() => (reciénDeslizado = false), 60);
  const pista = guia.querySelector('.g-pista');
  pista.style.transition = '';
  pista.style.transform = '';
  const ancho = guia.offsetWidth;
  if (d.dx < -ancho * 0.22 || d.v < -0.45) GU.paso++;
  else if (d.dx > ancho * 0.22 || d.v > 0.45) GU.paso--;
  ponPasoGuia();
}
guia.addEventListener('pointerup', sueltaGuia);
guia.addEventListener('pointercancel', sueltaGuia);

/** Un grupo archivado en el que otra persona ha cambiado algo vuelve a activos, y se avisa. */
function revisaArchivados() {
  const vuelven = A.despiertaArchivados();
  if (vuelven.length) aviso(`«${vuelven[0]}» vuelve a activos: hay cambios nuevos`);
  return vuelven.length > 0;
}

// ---------- Navegación ----------

function ir(cambios, { anim = true, reemplaza = false } = {}) {
  Object.assign(V, cambios);
  if (reemplaza) history.replaceState({ ...V }, '');
  else {
    history.pushState({ ...V }, '');
    profundidad++;
  }
  refresca(anim);
}

function atras() {
  if (profundidad > 0) history.back();
  else ir({ vista: padre() ?? 'inicio' }, { anim: false, reemplaza: true });
}

// Gesto de volver del navegador (deslizar desde el borde izquierdo en iPhone): el navegador ya anima el
// cambio con su captura de la pantalla, así que la app cambia sin su propia transición. Si no, se ve doble.
let bordeTocado = 0;
addEventListener('touchstart', (ev) => {
  if (ev.touches[0]?.clientX < 30) bordeTocado = performance.now();
}, { passive: true, capture: true });
const gestoDelNavegador = (ev) => ev.hasUAVisualTransition || performance.now() - bordeTocado < 1500;

/** Cambia de pantalla sin transiciones y las devuelve en el siguiente fotograma. */
function sinTransicion(cambio) {
  app.classList.add('quieto');
  cambio();
  void app.offsetWidth; // aplica el estado nuevo antes de volver a activar las transiciones
  requestAnimationFrame(() => app.classList.remove('quieto'));
}

addEventListener('popstate', (ev) => {
  if (app.classList.contains('hoja')) {
    // El gesto de volver con un panel abierto solo cierra el panel.
    cierraHoja();
    history.pushState({ ...V }, '');
    return;
  }
  profundidad = Math.max(0, profundidad - 1);
  if (ev.state) Object.assign(V, ev.state);
  if (gestoDelNavegador(ev)) sinTransicion(() => refresca(false));
  else refresca(false);
});

function abreGrupo(gid, pestana = 'gastos') {
  const g = A.grupo(gid);
  if (!g) return;
  if (!g.yo) return ir({ vista: 'quien', codigo: g.codigo });
  ir({ vista: 'grupo', gid, pestana, q: '' });
}

async function abreCodigo(codigo) {
  const g = A.porCodigo(codigo);
  if (g?.yo) return abreGrupo(g.id);
  if (g) return ir({ vista: 'quien', codigo });
  // Este dispositivo no conoce el grupo: se pide al servidor con el código del enlace.
  buscando = codigo;
  ir({ vista: 'quien', codigo });
  const encontrado = await A.traePorCodigo(codigo).catch(() => null);
  buscando = null;
  if (V.vista !== 'quien' || V.codigo !== codigo) return;
  if (encontrado?.yo) ir({ vista: 'grupo', gid: encontrado.id, pestana: 'gastos', q: '' }, { reemplaza: true });
  else refresca(false);
}

// ---------- Panel inferior y aviso ----------

function abreHoja(html) {
  hoja.innerHTML = html;
  hoja.scrollTop = 0;
  app.classList.add('hoja');
  $(`#v-${V.vista}`).inert = true;
  hoja.focus({ preventScroll: true });
}

function cierraHoja() {
  app.classList.remove('hoja');
  $(`#v-${V.vista}`).inert = false;
  if (hoja.contains(document.activeElement)) document.activeElement.blur(); // baja el teclado
  if (F && !F.id && !F.guardado) U.anota('gasto-abandona', '', U.tramoTiempo(Date.now() - F.t0));
  F = G = null;
  setTimeout(ensenaPistas, 0); // si el panel tapó la ayuda del gesto, sale al cerrarlo
  if (AV?.donde !== 'quien' && AV?.donde !== 'ajustes') AV = null;
}

/** Abre el panel o, si ya hay uno abierto, cambia su contenido. */
function muestraHoja(html) {
  if (!app.classList.contains('hoja')) return abreHoja(html);
  hoja.innerHTML = html;
  hoja.scrollTop = 0;
}

// Arrastrar el panel: sigue al dedo y, al soltar, se cierra si iba hacia abajo con ganas
// o ha bajado unos 80 pt (un cuarto si el panel es pequeño); si no, vuelve a su sitio (SPEC 3.16).
// Con el ratón se coge por el asa; con el dedo, desde cualquier parte si el panel está arriba del todo.
let arrastre = null;
let reciénArrastrado = 0;
hoja.addEventListener('pointerdown', (ev) => {
  const asa = ev.target.closest('.grab');
  if (!asa) return;
  asa.setPointerCapture(ev.pointerId);
  arrastre = { y: ev.clientY, dy: 0, t: ev.timeStamp, v: 0 };
  hoja.style.transition = 'none';
});
function mueveHoja(y, t) {
  const crudo = y - arrastre.y;
  const dy = crudo > 0 ? crudo : crudo / 6; // hacia arriba apenas cede
  const dt = t - arrastre.t;
  if (dt > 0) arrastre.v = (dy - arrastre.dy) / dt;
  arrastre.dy = dy;
  arrastre.t = t;
  hoja.style.transform = `translateY(${dy}px)`;
}
hoja.addEventListener('pointermove', (ev) => {
  if (arrastre && !toque) mueveHoja(ev.clientY, ev.timeStamp);
});

// Con el dedo: el gesto pasa a ser arrastre si baja más de lo que se mueve de lado y el panel
// estaba arriba del todo; si sube o va de lado, es scroll normal. Los campos de texto no arrastran.
let toque = null;
hoja.addEventListener('touchstart', (ev) => {
  toque = null;
  if (ev.touches.length > 1 || arrastre || ev.target.closest('input, textarea, select, [contenteditable], .grab')) return;
  const t = ev.touches[0];
  toque = { x: t.clientX, y: t.clientY, arriba: hoja.scrollTop <= 0 };
}, { passive: true });
hoja.addEventListener('touchmove', (ev) => {
  if (!toque) return;
  const t = ev.touches[0];
  if (!arrastre) {
    const dx = t.clientX - toque.x;
    const dy = t.clientY - toque.y;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (!toque.arriba || hoja.scrollTop > 0 || dy <= Math.abs(dx)) return void (toque = null);
    arrastre = { y: toque.y, dy: 0, t: ev.timeStamp, v: 0 }; // desde donde se tocó: va pegado al dedo
    hoja.style.transition = 'none';
  }
  ev.preventDefault(); // el panel sigue al dedo en vez de hacer scroll
  mueveHoja(t.clientY, ev.timeStamp);
}, { passive: false });
const sueltaToque = () => {
  if (!toque) return;
  toque = null;
  if (arrastre) sueltaHoja();
};
hoja.addEventListener('touchend', sueltaToque);
hoja.addEventListener('touchcancel', sueltaToque);
function sueltaHoja() {
  if (!arrastre) return;
  const { dy, v } = arrastre;
  arrastre = null;
  if (dy > 8) reciénArrastrado = performance.now(); // el toque que arrastró no pulsa el botón de debajo
  hoja.style.transition = '';
  hoja.style.transform = '';
  if (v > 0.3 || (v >= 0 && dy > Math.min(80, hoja.offsetHeight / 4))) {
    haptico();
    cierraHoja();
  }
}
// El arrastre con el dedo lo cierran touchend y touchcancel; estos, el del ratón y el del asa.
hoja.addEventListener('pointerup', () => !toque && sueltaHoja());
hoja.addEventListener('pointercancel', () => !toque && sueltaHoja());

function repintaHoja(html) {
  const arriba = hoja.scrollTop;
  const lado = $('#hoja .carril')?.scrollLeft ?? 0; // la fila de quién paga no vuelve al principio
  hoja.innerHTML = html;
  hoja.scrollTop = arriba;
  const carril = $('#hoja .carril');
  if (carril) carril.scrollLeft = lado;
}

const hojaAvatar = () => `<div class="grab"></div><h1>Tu avatar</h1>${selectorAvatar(AV)}`;

/** Repinta el sitio donde se está eligiendo avatar, sin perder lo escrito. */
function pintaAvatar() {
  if (AV.donde === 'grupo') {
    leeGrupoNuevo();
    repintaHoja(hojaNuevoGrupo(G, AV));
  } else if (AV.donde === 'quien' || AV.donde === 'ajustes') {
    AV.nombre = $(AV.donde === 'quien' ? '#q-nombre' : '#aj-nombre')?.value ?? AV.nombre;
    refresca(false);
  } else repintaHoja(hojaAvatar());
}

let relojAviso;
let fotoDeshacer = null;
/** Aviso inferior. Con `foto` (estado anterior) ofrece "Deshacer" durante 4,5 s. */
/** Descarga un fichero generado en el dispositivo (la imagen del informe). */
function guardaImagen(f) {
  const url = URL.createObjectURL(f);
  const a = Object.assign(document.createElement('a'), { href: url, download: f.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function aviso(texto, foto = null) {
  fotoDeshacer = foto;
  avisoEl.innerHTML = `<span>${esc(texto)}</span>${foto ? '<button data-a="deshacer">Deshacer</button>' : ''}`;
  avisoEl.classList.add('ver');
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => avisoEl.classList.remove('ver'), foto ? AVISO_CON_DESHACER : AVISO_CORTO);
}

// ---------- Avisos al móvil (SPEC 3.12) ----------

// El panel espera a que se vaya el aviso de "Grupo creado" o "Ya estás dentro": encima del cristal se transparenta.
const ESPERA_OFRECER_AVISOS = AVISO_CORTO + 400;

/** Tras crear o unirse a un grupo, una sola vez: panel propio antes de la ventana del sistema. */
function ofreceAvisos() {
  if (!Av.hay || Av.permiso() !== 'default' || A.ajuste('avisosPreguntado') || A.ajuste('avisos')) return;
  setTimeout(() => {
    if (app.classList.contains('hoja') || GU) return;
    abreHoja(hojaAvisos());
  }, ESPERA_OFRECER_AVISOS);
}

async function activaAvisos() {
  const r = await Av.activa(A.ajuste('formatoAvisos') ?? 'completa');
  A.ponAjuste('avisos', r === 'granted');
  if (r === 'granted') {
    aviso('Avisos activados');
    U.anota('avisos-activa');
  }
  else if (r === 'denied') aviso('Avisos bloqueados en el móvil');
  else if (r === 'error') aviso('No se han activado. Prueba otra vez');
}

/** Abre el grupo de un aviso tocado. */
function abreAviso(gid) {
  if (!A.grupo(gid)) return;
  cierraHoja();
  abreGrupo(gid);
}

// ---------- Formularios ----------

function leeGasto() {
  const c = $('#f-concepto');
  if (F && c) F.concepto = c.value;
}

/** Cambia solo el botón de la foto del ticket, sin repintar el panel (no se pierde lo que se está escribiendo). */
function repintaFoto() {
  const el = $('#f-ticket');
  if (el && F) el.outerHTML = botonFoto(F);
}

/**
 * La foto elegida (SPEC 3.3): se reduce y empieza a subirse ya; el gasto se puede seguir rellenando.
 * Si falla, se avisa y el gasto se guarda sin ella.
 */
function eligeTicket(archivo) {
  const f = F;
  const g = grupoActual();
  if (!f || !g) return;
  Object.assign(f, { subiendo: true, ticket: null, ticketUrl: null });
  // Todo el trabajo (reducir y subir) es una promesa: Guardar la espera entera.
  const trabajo = (async () => {
    let r;
    try {
      r = await T.prepara(g, archivo);
    } catch (e) {
      throw Object.assign(e ?? new Error('foto'), { alLeer: true });
    }
    if (f.subida !== trabajo || F !== f) return; // se quitó la foto o se cerró el panel sin guardar
    Object.assign(f, { ticket: r.ticket, ticketUrl: r.url });
    repintaFoto();
    await r.subida;
  })();
  f.subida = trabajo;
  repintaFoto();
  trabajo.then(
    () => {
      if (f.subida !== trabajo) return;
      Object.assign(f, { subida: null, subiendo: false });
      if (F === f) repintaFoto();
    },
    (e) => {
      if (f.subida !== trabajo) return;
      Object.assign(f, { subida: null, subiendo: false, ticket: null, ticketUrl: null });
      if (F !== f) return;
      repintaFoto();
      aviso(e?.alLeer ? 'No se ha podido leer la foto' : 'No se ha podido subir la foto. Prueba otra vez');
    },
  );
}

/** La miniatura del ticket en el detalle del gasto, cuando llega; si la foto ya no está, se dice (SPEC 3.4). */
function pintaMiniatura(x) {
  T.urlDe(x.ticket).then(
    (u) => {
      const b = $('#hoja .ticket-mini');
      if (b) b.innerHTML = `<img src="${esc(u)}" alt="">`;
    },
    () => {
      const b = $('#hoja .ticket-mini');
      if (b) b.outerHTML = '<p class="mut peq centro">La foto del ticket no se puede ver ahora.</p>';
    },
  );
}

function leeGrupoNuevo() {
  if (!G) return;
  G.nombre = $('#ng-nombre')?.value ?? G.nombre;
  G.yo = $('#ng-yo')?.value ?? G.yo;
}

function anadePersona() {
  leeGrupoNuevo();
  const campo = $('#ng-persona');
  const nombre = campo.value.trim();
  if (!nombre) return false;
  if ([G.yo.trim(), ...G.otros].some((n) => n.toLowerCase() === nombre.toLowerCase())) {
    aviso('Esa persona ya está en la lista');
    return false;
  }
  G.otros.push(nombre);
  return true;
}

/** Limpia lo escrito en el importe: coma decimal (el punto vale), seis cifras enteras y dos decimales como máximo. */
function limpiaImporte(crudo) {
  const t = crudo.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const coma = t.indexOf(',');
  let enteros = (coma < 0 ? t : t.slice(0, coma)).replace(/^0+(?=\d)/, '').slice(0, 6);
  if (coma < 0) return enteros;
  return `${enteros || '0'},${t.slice(coma + 1).replace(/,/g, '').slice(0, 2)}`;
}

/** Mientras se escribe el importe: el número grande, lo que toca a cada uno y, con importes a mano, lo que queda. */
function escribeImporte(campo) {
  const s = limpiaImporte(campo.value);
  if (campo.value !== s) campo.value = s;
  F.importe = s;
  $('#f-importe').innerHTML = importeHtml(s);
  if (F.aMano) pintaCuadre();
  else $('#f-reparto').textContent = repartoTexto(F);
  pintaPartes();
}

/** Lo que toca a cada uno en la lista del reparto, sin repintar el panel. */
function pintaPartes() {
  const parte = partesTexto(grupoActual(), F);
  for (const e of document.querySelectorAll('[data-parte]')) e.textContent = parte(e.dataset.parte);
}

/** Mientras se escriben importes a mano: el gris de cada casilla, la línea de lo que queda y el resumen, sin repintar el panel. */
function pintaCuadre() {
  const g = grupoActual();
  const auto = autoDe(g, F);
  for (const i of document.querySelectorAll('[data-fijo]')) i.placeholder = auto(i.dataset.fijo);
  const c = textoCuadre(g, F);
  const linea = $('#f-cuadre');
  linea.textContent = c.texto;
  linea.classList.toggle('neg', c.mal);
  linea.classList.toggle('mut', !c.mal);
  $('#f-reparto').textContent = repartoTexto(F);
}


/**
 * Lanza una petición de cuenta (entrar, crear, cambiar contraseña…) sin dejar que se repita mientras dura.
 * `hacer` devuelve `{ error }` con el texto para la persona o el resultado; con éxito se llama a `despues`.
 */
async function conCuenta(hacer, despues = () => {}) {
  if (ocupado) return;
  if (!N.activa) return aviso('No hay conexión con el servidor de cuentas');
  ocupado = true;
  try {
    const r = (await hacer()) ?? {};
    if (r.error) aviso(r.error);
    else despues(r);
  } catch {
    aviso('No se ha podido. Prueba otra vez');
  } finally {
    ocupado = false;
  }
}

/** Tras la bienvenida (con cuenta o como invitado): a Inicio y, si se llegó por un enlace, a ese grupo. */
function sigueTrasAcceso() {
  const codigo = C.despues;
  C = { modo: 'entrar', correo: '', primera: false, despues: null };
  ir({ vista: 'inicio', desdeAcceso: null }, { reemplaza: true });
  if (codigo) abreCodigo(codigo);
}

/** Hace un cambio en los datos, repinta y ofrece deshacerlo. */
function cambia(texto, hacer, { cerrar = true, anim = false } = {}) {
  const foto = A.instantanea();
  hacer();
  if (cerrar) cierraHoja();
  refresca(anim);
  aviso(texto, foto);
}

// ---------- Acciones ----------

const acciones = {
  // Inicio
  abrir: (v) => abreGrupo(v),
  demo: () => {
    V.desde = V.desdeAcceso = null;
    abreGrupo(A.cargaDemo());
  },
  deudas: () => abreHoja(hojaDeudas()),
  'ir-deuda': (v) => {
    cierraHoja();
    abreGrupo(v, 'saldos');
  },
  'nuevo-grupo': () => {
    G = { nombre: '', yo: A.ajuste('miNombre') ?? '', otros: [] };
    AV = avatarNuevo('grupo', A.ajuste('miAvatar') ?? null);
    abreHoja(hojaNuevoGrupo(G, AV));
  },
  'anadir-persona': () => {
    if (!anadePersona()) return;
    repintaHoja(hojaNuevoGrupo(G, AV));
    $('#ng-persona').focus();
  },
  'quitar-persona': (v) => {
    leeGrupoNuevo();
    G.otros.splice(Number(v), 1);
    repintaHoja(hojaNuevoGrupo(G, AV));
  },

  // Avatar: al crear un grupo, al unirse por enlace o desde la ficha propia
  'av-abrir': () => {
    AV.abierto = !AV.abierto;
    pintaAvatar();
  },
  'av-cat': (v) => {
    AV.cat = v;
    pintaAvatar();
  },
  'av-elige': (v) => {
    AV.avatar = v || null;
    A.ponAjuste('miAvatar', AV.avatar);
    if (AV.donde !== 'ficha') {
      AV.abierto = false;
      return pintaAvatar();
    }
    A.ponAvatar(V.gid, AV.avatar);
    cierraHoja();
    refresca(false);
    aviso(v ? 'Avatar cambiado' : 'Avatar quitado');
  },
  'av-ficha': () => {
    const g = grupoActual();
    AV = avatarNuevo('ficha', A.miembro(g, g.yo).avatar ?? null);
    abreHoja(hojaAvatar());
  },
  'crear-grupo': () => {
    anadePersona();
    const datos = { nombre: G.nombre.trim(), yo: G.yo.trim(), otros: [...G.otros], avatar: AV.avatar };
    if (!datos.nombre) return aviso('Pon un nombre al grupo');
    if (!datos.yo) return aviso('Pon tu nombre');
    const gid = A.creaGrupo(datos);
    U.anota('grupo-crea');
    A.ponAjuste('miNombre', datos.yo);
    cierraHoja();
    abreGrupo(gid);
    aviso('Grupo creado');
    ofreceAvisos();
  },
  unirme: () => abreHoja(hojaUnirme()),
  'entrar-enlace': () => {
    const codigo = codigoDe($('#un-enlace').value);
    if (!codigo) return aviso('Pega el enlace completo del grupo');
    cierraHoja();
    abreCodigo(codigo);
  },

  // ¿Quién eres? y acceso
  soy: (v) => {
    const g = A.porCodigo(V.codigo);
    A.unirse(g.id, { id: v });
    U.anota('entra-enlace', '', 'elige');
    ir({ vista: 'grupo', gid: g.id, pestana: 'gastos', q: '' }, { reemplaza: true });
    aviso('Ya estás dentro');
    ofreceAvisos();
  },
  'soy-nuevo': () => {
    const g = A.porCodigo(V.codigo);
    const nombre = $('#q-nombre').value.trim();
    if (!nombre) return aviso('Escribe tu nombre');
    if (A.unirse(g.id, { nombre, avatar: AV?.avatar ?? null }).error) return aviso('Ya hay alguien con ese nombre. Elígelo en la lista');
    AV = null;
    U.anota('entra-enlace', '', 'nuevo');
    ir({ vista: 'grupo', gid: g.id, pestana: 'gastos', q: '' }, { reemplaza: true });
    aviso('Ya estás dentro');
    ofreceAvisos();
  },
  acceso: () => {
    A.ponAjuste('accesoVisto', true);
    C = { modo: 'entrar', correo: '' };
    ir({ vista: 'acceso', desdeAcceso: V.vista });
  },
  'ac-modo': () => {
    C = { ...C, modo: C.modo === 'crear' ? 'entrar' : 'crear', correo: $('#ac-correo')?.value ?? '' };
    refresca(false);
  },
  // Bienvenida: seguir sin cuenta. Se puede entrar después desde Ajustes.
  invitado: () => {
    A.ponAjuste('accesoVisto', true);
    U.anota('cuenta', '', 'invitado');
    sigueTrasAcceso();
  },
  'no-acceso': () => {
    A.ponAjuste('accesoVisto', true);
    refresca(false);
  },
  'entrar-correo': () => {
    const correo = $('#ac-correo').value.trim();
    const clave = $('#ac-clave').value;
    if (!/^\S+@\S+\.\S+$/.test(correo)) return aviso('Escribe tu correo');
    if (clave.length < 8) return aviso(C.modo === 'crear' ? 'La contraseña necesita al menos 8 caracteres' : 'Escribe tu contraseña');
    C.correo = correo;
    const crear = C.modo === 'crear';
    conCuenta(() => (crear ? N.registra(correo, clave) : N.entraCorreo(correo, clave)), (r) => {
      if (crear) U.anota('cuenta', '', 'correo');
      if (!r.confirmar) return; // con sesión abierta, el aviso de sesión nueva cierra la pantalla
      C.modo = 'entrar';
      refresca(false);
      aviso('Te hemos enviado un correo. Ábrelo para confirmar');
    });
  },
  'entrar-google': () =>
    conCuenta(async () => ((await N.hayGoogle()) ? N.entraGoogle() : { error: 'El acceso con Google aún no está activado' })),
  olvido: () => {
    const correo = $('#ac-correo').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(correo)) return aviso('Escribe tu correo y vuelve a tocar');
    conCuenta(() => N.olvido(correo), () => aviso('Te hemos enviado un correo para cambiarla'));
  },

  // Ajustes
  ajustes: () => {
    AV = null;
    ir({ vista: 'ajustes', desde: V.vista === 'grupo' ? 'grupo' : 'inicio' });
  },
  'aj-nombre': () => {
    AV.nombre = $('#aj-nombre').value.trim();
    A.ponAjuste('miNombre', AV.nombre);
    $('#aj-nombre').blur();
    aviso(AV.nombre ? 'Nombre guardado' : 'Nombre quitado');
  },
  // Tema (SPEC 3.15): se aplica al momento; tema.js lo vuelve a poner al abrir la app.
  // Atajo de Inicio (SPEC 3.15): pasa al tema contrario del que se ve y lo deja fijo.
  tema: () => {
    const v = document.documentElement.dataset.tema === 'claro' ? 'oscuro' : 'claro';
    A.ponAjuste('tema', v);
    U.anota('tema', '', v);
    window.ponTema?.(v);
    const b = $('.view.on .tema-btn');
    if (!b) return;
    b.outerHTML = botonTema();
    $('.view.on .tema-btn')?.classList.add('gira'); // solo al tocar, no cada vez que se pinta Inicio
  },
  'aj-tema': (v) => {
    A.ponAjuste('tema', v);
    U.anota('tema', '', v);
    window.ponTema?.(v);
    AV.nombre = $('#aj-nombre')?.value ?? AV.nombre;
    refresca(false);
  },
  'aj-avisos': async (v) => {
    AV.nombre = $('#aj-nombre')?.value ?? AV.nombre;
    if (v === 'no') {
      A.ponAjuste('avisos', false);
      refresca(false);
      await Av.desactiva();
      return aviso('Avisos apagados');
    }
    await activaAvisos();
    refresca(false);
  },
  'aj-formato': (v) => {
    A.ponAjuste('formatoAvisos', v);
    AV.nombre = $('#aj-nombre')?.value ?? AV.nombre;
    refresca(false);
    $('.noti')?.classList.add('cambia');
    Av.actualiza(v);
  },
  'avisos-si': async () => {
    A.ponAjuste('avisosPreguntado', true);
    cierraHoja();
    await activaAvisos();
  },
  'avisos-no': () => {
    A.ponAjuste('avisosPreguntado', true);
    cierraHoja();
  },
  'aj-uso': (v) => {
    if (v === 'no') U.vacia(); // lo ya sumado se envía; desde ahora no se cuenta nada
    A.ponAjuste('uso', v === 'si');
    AV.nombre = $('#aj-nombre')?.value ?? AV.nombre;
    refresca(false);
  },
  'aj-vibra': (v) => {
    A.ponAjuste('vibra', v === 'si');
    AV.nombre = $('#aj-nombre')?.value ?? AV.nombre;
    refresca(false);
  },
  'cambiar-clave': () => {
    const clave = $('#aj-clave').value;
    if (clave.length < 8) return aviso('La contraseña necesita al menos 8 caracteres');
    conCuenta(() => N.cambiaClave(clave), () => {
      $('#aj-clave').value = '';
      $('#aj-clave').blur();
      aviso('Contraseña cambiada');
    });
  },
  salir: () =>
    conCuenta(async () => (await A.cierraSesion(), {}), () => {
      refresca(false);
      aviso('Sesión cerrada');
    }),
  'borrar-datos': () => abreHoja(hojaBorrarDatos()),
  'borrar-si': async () => {
    cierraHoja();
    await A.cierraSesion().catch(() => null);
    A.borraTodo();
    AV = null;
    window.ponTema?.();
    ir({ vista: 'inicio', gid: null, desde: null, desdeAcceso: null }, { anim: false, reemplaza: true });
    aviso('Datos borrados');
  },

  // Guía de instalación
  guia: () => abreGuia(null),
  'g-sigue': () => {
    GU.paso++;
    ponPasoGuia();
  },
  'g-atras': () => {
    GU.paso--;
    ponPasoGuia();
  },
  'g-manual': () => {
    GU.manual = true;
    GU.paso = 1;
    pintaLaGuia();
  },
  'g-instalar': async () => {
    const hecha = await instalaYa();
    if (!GU) return;
    if (hecha) Object.assign(GU, { hecha: true, paso: 1 });
    else Object.assign(GU, { manual: true, paso: 0 });
    pintaLaGuia();
  },
  'g-copiar': async () => {
    const enlace = `${location.origin}${location.pathname}?g=${encodeURIComponent(GU.codigo)}`;
    try {
      await navigator.clipboard.writeText(enlace);
      cierraGuia();
      aviso('Enlace copiado. Pégalo al abrir la app');
    } catch {
      cierraGuia();
    }
  },
  'g-nav': (v) => {
    if (!GU || GU.nav === v) return;
    GU.nav = v;
    const c = guia.querySelector('.g-una-c');
    c.innerHTML = pintaUna(GU);
    c.classList.remove('cambia');
    void c.offsetWidth; // vuelve a lanzar la entrada de los pasos
    c.classList.add('cambia');
    c.querySelector(`[data-v="${v}"]`)?.focus({ preventScroll: true });
  },
  'g-fin': cierraGuia,
  'g-cerrar': cierraGuia,
  // Grupo
  atras,
  opciones: () => abreHoja(hojaOpciones(grupoActual())),
  archivar: () => {
    const foto = A.instantanea();
    A.archiva(V.gid, true);
    cierraHoja();
    atras();
    aviso('Archivado: ya no cuenta en tu saldo', foto);
  },
  desarchivar: () => cambia('Desarchivado', () => A.archiva(V.gid, false)),
  /** Desde Inicio, deslizando la tarjeta: cambia de activo a archivado o al revés. */
  'archivar-inicio': (gid) => {
    const g = A.grupo(gid);
    if (!g) return;
    const ya = A.archivado(g);
    cambia(ya ? 'Vuelve a contar en tu saldo' : 'Ya no cuenta en tu saldo', () => A.archiva(gid, !ya), { cerrar: false });
  },
  'quitar-ejemplo': () => cambia('Ejemplo quitado', () => A.quitaEjemplo(V.gid)),
  'quitar-ejemplo-inicio': (v) => cambia('Ejemplo quitado', () => A.quitaEjemplo(v)),
  pestana: (v) => {
    if (v === V.pestana) return;
    const antes = PESTANAS.indexOf(V.pestana);
    ir({ pestana: v, antes: V.pestana }, { anim: PESTANAS.indexOf(v) > antes ? 'der' : 'izq', reemplaza: true });
    V.antes = null; // el indicador solo se desliza una vez
  },
  persona: (v) => {
    cierraHoja();
    ir({ vista: 'persona', persona: v });
  },
  // Marcar un pago pide confirmación; desmarcarlo no, y se puede deshacer (SPEC 3.5).
  pagar: (v) => {
    const g = grupoActual();
    const p = A.cuentas(g).pagos.find((x) => x.clave === v);
    if (!p) return;
    if (p.hecho) return cambia('Pago desmarcado', () => A.alternaPago(V.gid, v));
    muestraHoja(hojaPagar(g, p));
  },
  'pagar-si': (v) => {
    U.anota('pago-marca');
    cambia('Pago marcado', () => A.alternaPago(V.gid, v));
  },
  // Recordar por WhatsApp: el mensaje va escrito y se elige el chat en WhatsApp (la app no tiene teléfonos).
  recordar: (v) => {
    const g = grupoActual();
    const p = A.cuentas(g).pagos.find((x) => x.clave === v);
    if (!p) return;
    ultimaFrase = otraFrase(ultimaFrase);
    U.anota('recuerda');
    const texto = recordatorio({ deudor: A.miembro(g, p.de).nombre, cobra: A.miembro(g, g.yo).nombre, importe: p.importe, grupo: g.nombre, enlace: enlaceDe(g) }, ultimaFrase);
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  },
  // Cerrar Triki (SPEC 3.14): simbólico, no cambia datos. Se dibuja la imagen y se deja lista para compartir.
  informe: async () => {
    const g = grupoActual();
    informeArchivo = null;
    U.anota('informe');
    abreHoja(hojaInforme(g));
    const blob = await pintaInforme($('#informe'), g, vecesInforme++);
    if (blob) informeArchivo = new File([blob], archivoDe(g), { type: 'image/png' });
  },
  'informe-compartir': () => {
    const f = informeArchivo;
    if (!f) return;
    if (navigator.canShare?.({ files: [f] })) {
      navigator.share({ files: [f] }).catch(() => {
        /* la persona cerró el menú de compartir */
      });
      return;
    }
    guardaImagen(f);
    aviso('Imagen guardada. Adjúntala en WhatsApp');
  },
  'informe-guardar': () => {
    if (!informeArchivo) return;
    guardaImagen(informeArchivo);
    aviso('Imagen guardada');
  },
  invitar: () => abreHoja(hojaInvitar(grupoActual())),
  wa: async () => {
    const texto = mensajeDe(grupoActual());
    U.anota('invita', '', 'whatsapp');
    cierraHoja();
    if (navigator.share) {
      try {
        await navigator.share({ text: texto });
      } catch {
        /* la persona cerró el menú de compartir */
      }
    } else window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  },
  copiar: async () => {
    const enlace = enlaceDe(grupoActual());
    U.anota('invita', '', 'copiar');
    cierraHoja();
    try {
      await navigator.clipboard.writeText(enlace);
      aviso('Enlace copiado');
    } catch {
      aviso('No se ha podido copiar. Usa "Enviar por WhatsApp"');
    }
  },
  regenerar: () => {
    cambia('Enlace nuevo. El anterior ya no sirve', () => A.regeneraEnlace(V.gid), { cerrar: false });
    repintaHoja(hojaInvitar(grupoActual()));
  },

  // Gasto: nuevo, editar, detalle
  nuevo: () => {
    const g = grupoActual();
    F = { id: null, importe: '', concepto: '', pagador: g.yo, participantes: g.miembros.map((m) => m.id), categoria: 'ia', cat: false, aMano: false, fijos: {}, ticket: null, ticketUrl: null, t0: Date.now() };
    U.anota('gasto-abre');
    abreHoja(hojaGasto(g, F));
    $('#f-importe-in').focus({ preventScroll: true }); // dentro del toque en "+": así el móvil saca el teclado numérico
  },
  editar: (v) => {
    const g = grupoActual();
    const x = g.gastos.find((y) => y.id === v);
    const fijos = Object.fromEntries(Object.entries(x.fijos ?? {}).map(([id, c]) => [id, aTeclado(c)]));
    F = { id: x.id, importe: aTeclado(x.importe), concepto: x.concepto, pagador: x.pagador, participantes: [...x.participantes], categoria: x.categoria, cat: false, aMano: !!x.fijos, fijos, ticket: x.ticket ?? null, ticketUrl: null };
    muestraHoja(hojaGasto(g, F)); // desde el detalle o al deslizar la fila a la derecha (SPEC 3.4)
    if (F.ticket) {
      const f = F;
      T.urlDe(f.ticket).then((u) => { if (F === f && f.ticket) { f.ticketUrl = u; repintaFoto(); } }, () => {});
    }
  },
  // El botón junto al concepto despliega las categorías debajo (SPEC 3.3).
  fcatabre: () => {
    leeGasto();
    F.cat = !F.cat;
    F.escribe = false;
    repintaHoja(hojaGasto(grupoActual(), F));
  },
  'a-concepto': () => $('#f-concepto')?.focus(),
  fpaga: (v) => {
    leeGasto();
    F.pagador = v;
    repintaHoja(hojaGasto(grupoActual(), F));
  },
  // Cada persona se quita o se pone; "Todos" vuelve a marcar a todo el mundo (SPEC 3.3).
  fparte: (v) => {
    leeGasto();
    const g = grupoActual();
    const ids = g.miembros.map((m) => m.id);
    if (v === 'todos') F.participantes = ids;
    else {
      const dentro = F.participantes.includes(v);
      F.participantes = ids.filter((id) => (id === v ? !dentro : F.participantes.includes(id)));
    }
    for (const id of Object.keys(F.fijos)) if (!F.participantes.includes(id)) delete F.fijos[id]; // quien sale pierde lo escrito
    repintaHoja(hojaGasto(g, F));
  },
  // Importes a mano (SPEC 3.3): abre una casilla por persona; al cerrarlo se borra lo escrito.
  fmano: () => {
    leeGasto();
    F.aMano = !F.aMano;
    if (!F.aMano) F.fijos = {};
    repintaHoja(hojaGasto(grupoActual(), F));
    if (F.aMano) $('[data-fijo]')?.focus({ preventScroll: true });
  },
  fcat: (v) => {
    leeGasto();
    F.categoria = v;
    F.escribe = false;
    repintaHoja(hojaGasto(grupoActual(), F));
  },
  // Escribir una categoría a mano (SPEC 3.3): abre el campo; "Añadir" la elige y la guarda en el grupo al guardar el gasto.
  'fcat-escribe': () => {
    leeGasto();
    F.escribe = true;
    repintaHoja(hojaGasto(grupoActual(), F));
    $('#f-cat-nueva')?.focus({ preventScroll: true });
  },
  'fcat-anade': () => {
    leeGasto();
    const campo = $('#f-cat-nueva');
    const g = grupoActual();
    const fijas = Object.entries(CATS).map(([id, c]) => ({ id, n: c.n }));
    const r = buscaOAnade(propiasDe(g, F), campo?.value ?? '', A.idPropia(), fijas);
    if ('error' in r) {
      if (r.error === 'vacio') { campo?.focus(); return aviso('Escribe el nombre de la categoría'); }
      return aviso('El grupo ya tiene 5 categorías propias');
    }
    if (r.nueva) F.nueva = r.propias[r.propias.length - 1];
    Object.assign(F, { categoria: r.id, escribe: false, cat: false });
    repintaHoja(hojaGasto(g, F));
  },
  // Foto del ticket (SPEC 3.3): verla en grande o quitarla. Elegirla va por el evento `change` del selector.
  'fticket-ver': () => F?.ticketUrl && abreVisor(F.ticketUrl),
  'fticket-quita': () => {
    if (!F) return;
    Object.assign(F, { ticket: null, ticketUrl: null, subiendo: false, subida: null });
    repintaFoto();
  },
  'ver-ticket': (v) => {
    const x = grupoActual()?.gastos.find((y) => y.id === v);
    if (x?.ticket) T.urlDe(x.ticket).then(abreVisor, () => aviso('La foto no se puede abrir ahora'));
  },
  guardar: () => {
    leeGasto();
    // Si la foto aún se está subiendo, se espera y se guarda después (SPEC 3.3).
    if (F.subida) {
      const f = F;
      const b = $('#hoja [data-a="guardar"]');
      if (b) { b.disabled = true; b.textContent = 'Subiendo foto…'; }
      f.subida.then(() => F === f && acciones.guardar(), () => { if (b?.isConnected) { b.disabled = false; b.textContent = f.id ? 'Guardar cambios' : 'Guardar gasto'; } });
      return;
    }
    const importe = aCentimos(F.importe);
    if (!importe) return aviso('Pon un importe');
    if (!F.participantes.length) return aviso('Elige al menos una persona');
    const c = cuadreDe(F);
    if (c.error) return aviso(textoCuadre(grupoActual(), F).texto);
    const { id, pagador, participantes, categoria } = F;
    const datos = { concepto: F.concepto.trim() || 'Gasto sin nombre', importe, pagador, participantes, fijos: c.fijos, categoria, ticket: F.ticket ?? null, nueva: F.nueva ?? null };
    // Un gasto nuevo lleva a lo alto de la lista y entra solo su fila (revelaAlDeslizar). Repetir la
    // entrada de toda la pantalla mientras se cierra el panel y baja el teclado daba tirones.
    const otraPestana = !id && V.pestana !== 'gastos';
    F.guardado = true;
    if (id) U.anota('gasto-edita');
    else U.anota('gasto-guarda', '', U.tramoTiempo(Date.now() - F.t0));
    if (Object.keys(c.fijos ?? {}).length) U.anota('importes-mano');
    if (!id && categoria !== 'ia') U.anota('categoria-cambia');
    if (!id) {
      Object.assign(V, { pestana: 'gastos', q: '' });
      const sc = $(`#v-${V.vista} .scroll`);
      if (sc) sc.scrollTop = 0;
    }
    cambia(id ? 'Gasto actualizado' : 'Gasto guardado', () => {
      A.guardaGasto(V.gid, datos, id);
      if (!id && !A.ajuste('primerGasto')) A.ponAjuste('primerGasto', true);
    }, { anim: otraPestana });
  },
  detalle: (v) => {
    const g = grupoActual();
    const x = g.gastos.find((y) => y.id === v);
    abreHoja(hojaDetalle(g, A.cuentas(g), x));
    if (x.ticket) pintaMiniatura(x);
  },
  // Eliminar pide una segunda comprobación; después sigue pudiéndose deshacer.
  eliminar: (v) => {
    const g = grupoActual();
    muestraHoja(hojaEliminar(g, g.gastos.find((x) => x.id === v)));
  },
  'eliminar-si': (v) => cambia('Gasto eliminado', () => A.eliminaGasto(V.gid, v)),
  restaurar: (v) => cambia('Gasto restaurado', () => A.restauraGasto(V.gid, v)),

  // Revisiones (SPEC 3.6): una edición se aprueba o se vuelve a como estaba; las peticiones antiguas se aceptan o se dejan.
  aprobar: (v) => {
    if (!puedeRevisar(v)) return aviso('La tiene que revisar otra persona');
    U.anota('revision', '', 'aprobar');
    cambia('Edición aprobada', () => A.apruebaEdicion(V.gid, v), { cerrar: false });
  },
  'como-estaba': (v) => {
    if (!puedeRevisar(v)) return aviso('La tiene que revisar otra persona');
    U.anota('revision', '', 'como-estaba');
    cambia('Ha vuelto a como estaba', () => A.deshaceEdicion(V.gid, v), { cerrar: false });
  },
  aceptar: (v) => {
    const x = grupoActual().gastos.find((y) => y.id === v);
    if (x?.revision?.autor === grupoActual().yo) return aviso('La tiene que aceptar otra persona');
    const iguales = x && A.propuesta(x).sinFijos; // los importes a mano ya no caben (SPEC 5, 2c)
    cambia(iguales ? 'Cambio aplicado. Ahora se reparte a partes iguales' : 'Cambio aplicado', () => A.aceptaCambio(V.gid, v));
  },
  dejar: (v) => {
    const mia = grupoActual().gastos.find((y) => y.id === v)?.revision?.autor === grupoActual().yo;
    cambia(mia ? 'Petición retirada' : 'Revisión cerrada', () => A.cierraRevision(V.gid, v));
  },

  // Común
  cerrar: cierraHoja,
  deshacer: () => {
    if (!fotoDeshacer) return;
    U.anota('deshacer');
    A.restaura(fotoDeshacer);
    refresca(false);
    aviso('Deshecho');
  },
};

/** Una edición en revisión la revisa cualquiera menos quien la hizo (SPEC 3.6). */
function puedeRevisar(id) {
  const g = grupoActual();
  const r = g?.gastos.find((y) => y.id === id)?.revision;
  return r?.tipo === 'edicion' && r.autor !== g.yo;
}

// ---------- Eventos ----------

let gesto = null;
let reciénDeslizado = false;

document.addEventListener('click', (ev) => {
  if (reciénDeslizado || performance.now() - reciénArrastrado < 400) return;
  const b = ev.target.closest?.('[data-a]');
  if (!b || !acciones[b.dataset.a]) return;
  haptico();
  acciones[b.dataset.a](b.dataset.v);
});

// La barra inferior encoge al bajar por la pantalla y vuelve al subir o al llegar arriba (DESIGN_SYSTEM, Nav).
// El scroll no burbujea: se escucha en captura. Un margen evita que baile con movimientos mínimos.
let ultimoScroll = 0;
document.addEventListener('scroll', (ev) => {
  const sc = ev.target;
  if (!sc.classList?.contains('con-nav')) return;
  const y = sc.scrollTop, d = y - ultimoScroll;
  if (Math.abs(d) < 6 && y > 24) return;
  ultimoScroll = y;
  const alFinal = y + sc.clientHeight >= sc.scrollHeight - 2; // el rebote del final no cuenta como subir
  if (y <= 24 || (d < 0 && !alFinal)) app.classList.remove('nav-compacta');
  else if (d > 0) app.classList.add('nav-compacta');
}, { capture: true, passive: true });

// Foto del ticket elegida en el selector del móvil (SPEC 3.3).
document.addEventListener('change', (ev) => {
  if (ev.target.id !== 'f-ticket-in') return;
  const archivo = ev.target.files?.[0];
  ev.target.value = '';
  if (archivo) eligeTicket(archivo);
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'q') {
    if (!V.q && ev.target.value) U.anota('busca'); // una vez por búsqueda, no por letra
    V.q = ev.target.value;
    const g = grupoActual();
    $('#lista').innerHTML = listaGastos(g, A.cuentas(g), V);
  } else if (ev.target.id === 'f-concepto') {
    F.concepto = ev.target.value;
    if (F.categoria === 'ia') $('#f-cat').outerHTML = botonCategoria(grupoActual(), F);
  } else if (ev.target.id === 'f-importe-in' && F) {
    escribeImporte(ev.target);
  } else if (ev.target.dataset.fijo && F) {
    F.fijos[ev.target.dataset.fijo] = ev.target.value;
    pintaCuadre();
  }
});

const AL_PULSAR_INTRO = { 'f-cat-nueva': 'fcat-anade', 'f-importe-in': 'a-concepto', 'f-concepto': 'guardar', 'ng-persona': 'anadir-persona', 'un-enlace': 'entrar-enlace', 'q-nombre': 'soy-nuevo', 'ac-correo': 'entrar-correo', 'ac-clave': 'entrar-correo', 'aj-nombre': 'aj-nombre', 'aj-clave': 'cambiar-clave' };
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && visorAbierto()) return cierraVisor();
  if (ev.key === 'Escape' && GU) return cierraGuia();
  if (ev.key === 'Escape' && app.classList.contains('hoja')) return cierraHoja();
  if (ev.key !== 'Enter' || ev.isComposing) return;
  if (ev.target.id === 'q') return ev.target.blur();
  const accion = AL_PULSAR_INTRO[ev.target.id];
  if (accion) {
    ev.preventDefault();
    acciones[accion]();
  }
});

// Deslizar una fila de gasto: a la izquierda elimina, a la derecha edita.
// Deslizar una tarjeta de grupo en Inicio: solo a la izquierda, archiva o desarchiva (SPEC 3.1).
document.addEventListener('pointerdown', (ev) => {
  const fila = ev.target.closest('.sw .row, .tarjeta.desliza > .grupo');
  if (fila) gesto = { fila, grupo: fila.classList.contains('grupo'), x: ev.clientX, y: ev.clientY, dx: 0, activo: false };
});
document.addEventListener('pointermove', (ev) => {
  if (!gesto) return;
  const dx = gesto.grupo ? Math.min(ev.clientX - gesto.x, 0) : ev.clientX - gesto.x;
  const dy = ev.clientY - gesto.y;
  if (!gesto.activo) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      gesto.activo = true;
      gesto.fila.parentElement.classList.add('mueve');
    }
    else {
      if (Math.abs(dy) > 10) gesto = null;
      return;
    }
  }
  // Sigue al dedo; pasado el tope cede cada vez menos, como una goma.
  const lejos = Math.abs(dx);
  const exceso = lejos - TOPE_GESTO;
  gesto.dx = Math.sign(dx) * (exceso > 0 ? TOPE_GESTO + (exceso * 0.55 * TOPE_GESTO) / (TOPE_GESTO + 0.55 * exceso) : lejos);
  gesto.fila.style.transition = 'none';
  gesto.fila.style.transform = `translateX(${gesto.dx}px)`;
  const listo = lejos > UMBRAL_GESTO;
  if (listo !== gesto.listo) {
    gesto.listo = listo;
    gesto.fila.parentElement.classList.toggle('listo', listo);
    if (listo) haptico();
  }
});
const esTarjetaGrupo = (fila) => fila.classList.contains('grupo');
function sueltaGesto() {
  if (!gesto) return;
  const { fila, dx, activo } = gesto;
  gesto = null;
  if (!activo) return;
  reciénDeslizado = true;
  setTimeout(() => (reciénDeslizado = false), 60);
  fila.style.transition = 'transform var(--t-swipe) var(--ease-out)';
  fila.style.transform = '';
  fila.parentElement.classList.remove('listo');
  if (esTarjetaGrupo(fila)) fila.addEventListener('transitionend', () => fila.parentElement?.classList.remove('mueve'), { once: true });
  if (Math.abs(dx) <= UMBRAL_GESTO) return;
  if (esTarjetaGrupo(fila)) {
    if (!A.ajuste('archivarHecho')) A.ponAjuste('archivarHecho', true);
    return acciones['archivar-inicio'](fila.dataset.v);
  }
  if (!A.ajuste('gestoVisto')) A.ponAjuste('gestoVisto', true);
  U.anota('desliza', '', dx < 0 ? 'eliminar' : 'editar');
  acciones[dx < 0 ? 'eliminar' : 'editar'](fila.dataset.v);
}
document.addEventListener('pointerup', sueltaGesto);
document.addEventListener('pointercancel', sueltaGesto);

// ---------- Arranque ----------

// Parámetros de prueba: ?demo=1 carga el grupo de ejemplo, ?demo=invitado lo abre como quien llega
// por enlace, ?reiniciar=1 borra todo. ?g=<código> es el enlace de invitación.
const parametros = new URLSearchParams(location.search);
// Borrar todo solo funciona en local: un enlace publicado no puede vaciar los datos de nadie.
const enLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if (enLocal && parametros.has('reiniciar')) A.borraTodo();
const demo = parametros.has('demo') ? A.cargaDemo({ invitado: parametros.get('demo') === 'invitado' }) : null;
// Quien tenía el ejemplo antiguo (Lisboa) pasa al nuevo (India): son datos inventados, no se pierde nada.
if (!demo && A.grupos().some((g) => g.id === 'demo-lisboa')) A.cargaDemo();
const codigo = parametros.get('g');
// Estadísticas de uso anónimas (SPEC 3.17): sin quién ni grupo, y nada guardado en el dispositivo.
// No cuentan el grupo de ejemplo ni la app en local (salvo ?uso=1, para probarlo).
const cuentaEnLocal = enLocal && parametros.has('uso');
U.configura({
  envia: (lote) => N.cuentaUso(lote, VERSION),
  puede: () => N.activa && A.ajuste('uso') !== false && (!enLocal || cuentaEnLocal) && !enEjemplo(),
});
U.anota('abre', '', instalada() ? 'instalada' : 'navegador');
document.addEventListener('visibilitychange', () => (document.hidden ? U.pausa() : U.sigue()));
addEventListener('pagehide', () => U.pausa());
setInterval(U.vacia, 30_000);
addEventListener('error', () => U.anota('error'));
addEventListener('unhandledrejection', () => U.anota('error'));
// Al volver de Google o de un enlace de correo, la sesión llega en la dirección: no se limpia hasta que la nube la ha leído.
const vuelveDeCuenta = /access_token=|error_description=|[?&#]code=/.test(location.href);
if (!vuelveDeCuenta) history.replaceState({ ...V }, '', location.pathname);
// Primera vez en el dispositivo (SPEC 7): bienvenida con Google, correo o invitado. No a quien ya tiene grupos ni en las pruebas.
const primeraVez = !A.ajuste('accesoVisto') && !demo && !vuelveDeCuenta && !A.grupos().some((g) => !A.esEjemplo(g));
if (primeraVez) {
  C = { modo: 'entrar', correo: '', primera: true, despues: codigo };
  V.vista = 'acceso';
}
// Animación de entrada (SPEC 3.13): completa la primera vez en este dispositivo, corta las demás.
const entrada = intro(document.getElementById('intro'), { completa: !A.ajuste('introVista') });
A.ponAjuste('introVista', true);
refresca(true);
if (primeraVez) history.replaceState({ ...V }, '');
else if (codigo) abreCodigo(codigo);
else if (demo) abreGrupo(demo);
else if (parametros.get('abre')) abreAviso(parametros.get('abre'));
// Avisos: el globo se quita al abrir la app; si el permiso se retiró desde el sistema, se apagan.
Av.limpiaGlobo();
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && Av.limpiaGlobo());
Av.alTocarAviso(abreAviso);
if (A.ajuste('avisos') && Av.permiso() !== 'granted') A.ponAjuste('avisos', false);
revisaArchivados();
// Primera vez en el navegador de un móvil: guía de instalación. Con un enlace de invitación sale antes de entrar (opción A).
if (parametros.has('guia') || (enMovil && !instalada() && !A.ajuste('guiaVista'))) entrada.then(() => abreGuia(codigo));
// Al acabar la animación de entrada, la ayuda del gesto de archivar (si la guía no la tapa).
entrada.then(() => { if (!GU) ensenaPistas(); });

// La nube: recupera la sesión, trae los grupos y avisa de los cambios de cuenta.
A.conecta((evento) => {
  const cuenta = N.usuario() && !N.usuario().anonimo;
  // Otra sesión en este dispositivo: sus avisos pasan a la sesión nueva.
  if (evento === 'SIGNED_IN' && A.ajuste('avisos')) Av.actualiza(A.ajuste('formatoAvisos') ?? 'completa');
  if (evento === 'PASSWORD_RECOVERY') {
    AV = null;
    ir({ vista: 'ajustes', desde: 'inicio' });
    return aviso('Escribe tu contraseña nueva y toca Cambiar');
  }
  if (cuenta && !A.ajuste('accesoVisto')) A.ponAjuste('accesoVisto', true);
  if (cuenta && V.vista === 'acceso' && C.primera) {
    sigueTrasAcceso();
    return aviso('Has entrado. Tus grupos se guardan en tu cuenta');
  }
  if (evento === 'SIGNED_IN' && cuenta && V.vista === 'acceso') {
    atras();
    return aviso('Has entrado. Tus grupos se guardan en tu cuenta');
  }
  revisaArchivados();
  if (!app.classList.contains('hoja')) refresca(false);
}).finally(() => {
  if (vuelveDeCuenta) history.replaceState({ ...V }, '', location.pathname);
});

// Otra pestaña ha cambiado los datos: se repinta sin animación.
A.suscribe(() => {
  revisaArchivados();
  if (!app.classList.contains('hoja')) refresca(false);
});
