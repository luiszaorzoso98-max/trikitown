// TrikiTown: arranque, navegación entre pantallas, paneles, avisos, gestos y acciones.
// Las pantallas se pintan como HTML en src/features; aquí se decide qué pasa al tocar.
import * as A from './lib/almacen.js';
import { formato, aCentimos, aTeclado } from './domain/dinero.js';
import { esc } from './ui/html.js';
import { pintaInicio, hojaDeudas, hojaNuevoGrupo, hojaUnirme } from './features/grupos/inicio.js';
import { pintaGrupo } from './features/grupos/grupo.js';
import { listaGastos } from './features/gastos/lista.js';
import { hojaGasto, hojaDetalle, hojaRevision, hojaEliminar, resumen, repartoTexto } from './features/gastos/hojas.js';
import { selectorAvatar, categoriaDe } from './lib/avatares.js';
import { pintaPersona } from './features/personas/ficha.js';
import { hojaInvitar, pintaQuien, enlaceDe, mensajeDe, codigoDe } from './features/invitar/invitar.js';
import { pintaAcceso } from './features/acceso/acceso.js';

const $ = (s) => document.querySelector(s);
const app = $('#app');
const hoja = $('#hoja');
const avisoEl = $('#aviso');
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
const css = getComputedStyle(document.documentElement);
const T_CUENTA = parseFloat(css.getPropertyValue('--t-count')) || 650;
const AVISO_CON_DESHACER = 4500;
const AVISO_CORTO = 1900;
const UMBRAL_GESTO = 80;
const TOPE_GESTO = 110; // a partir de aquí la fila cede cada vez menos
const PESTANAS = ['gastos', 'saldos', 'graficas', 'actividad'];

// Dónde está la persona. Niveles: Inicio (0) → Grupo, Acceso o ¿Quién eres? (1) → Ficha de persona (2).
const V = { vista: 'inicio', gid: null, pestana: 'gastos', filtro: null, q: '', persona: null, codigo: null };
const NIVEL = { inicio: 0, grupo: 1, acceso: 1, quien: 1, persona: 2 };
let profundidad = 0; // pasos hacia delante en el historial del navegador, para saber si "volver" puede usarlo

let F = null; // formulario de gasto abierto
let N = null; // formulario de grupo nuevo
let R = null; // petición de revisión abierta
let AV = null; // avatar que se está eligiendo: al crear un grupo, al unirse o desde la ficha
const avatarNuevo = (donde, avatar = null) => ({ donde, avatar, cat: categoriaDe(avatar), abierto: donde === 'ficha', nombre: '' });

const grupoActual = () => (V.gid ? A.grupo(V.gid) : null);

// ---------- Respuesta háptica ----------

// Android vibra con la API estándar. Safari en iPhone no la tiene, pero da un toque háptico al
// cambiar un interruptor (<input type="checkbox" switch>): se pulsa uno invisible.
function haptico() {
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
  const raiz = document.documentElement.style;
  raiz.setProperty('--alto', `${vista.height}px`);
  raiz.setProperty('--arriba', `${vista.offsetTop}px`);
  if (document.activeElement?.matches?.('input')) document.activeElement.scrollIntoView({ block: 'nearest' });
}
if (vista) {
  vista.addEventListener('resize', ajustaAlto);
  vista.addEventListener('scroll', ajustaAlto);
  ajustaAlto();
}

// ---------- Pintar ----------

function pinta(nombre) {
  const g = grupoActual();
  if (nombre === 'inicio') return pintaInicio();
  if (nombre === 'acceso') return pintaAcceso();
  if (nombre === 'quien') {
    if (AV?.donde !== 'quien') AV = avatarNuevo('quien');
    return pintaQuien(V.codigo ? A.porCodigo(V.codigo) : null, AV);
  }
  if (!g) return '';
  const k = A.cuentas(g);
  return nombre === 'grupo' ? pintaGrupo(g, k, V) : pintaPersona(g, k, V);
}

/** Repinta la pantalla actual (y la que queda detrás). Con `anim`, lanza las animaciones de entrada. */
function refresca(anim = false) {
  const g = grupoActual();
  if ((V.vista === 'grupo' || V.vista === 'persona') && (!g || !g.yo)) V.vista = 'inicio';
  for (const nombre of Object.keys(NIVEL)) {
    const el = $(`#v-${nombre}`);
    const actual = nombre === V.vista;
    const detras = !actual && (nombre === 'inicio' ? NIVEL[V.vista] > 0 : nombre === 'grupo' && V.vista === 'persona');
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
  if (anim) cuenta($(`#v-${V.vista}`));
}

/** La cifra principal cuenta desde cero al entrar en la pantalla. */
function cuenta(raiz) {
  if (sinMovimiento.matches) return;
  for (const el of raiz.querySelectorAll('[data-count]')) {
    const fin = Number(el.dataset.count);
    const t0 = performance.now();
    const paso = (t) => {
      const q = Math.min(1, Math.max(0, (t - t0) / T_CUENTA));
      el.textContent = formato(Math.round(fin * (1 - (1 - q) ** 3)));
      if (q < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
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
  else ir({ vista: V.vista === 'persona' ? 'grupo' : 'inicio' }, { anim: false, reemplaza: true });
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
  refresca(false);
});

function abreGrupo(gid, pestana = 'gastos') {
  const g = A.grupo(gid);
  if (!g) return;
  if (!g.yo) return ir({ vista: 'quien', codigo: g.codigo });
  ir({ vista: 'grupo', gid, pestana, filtro: null, q: '' });
}

function abreCodigo(codigo) {
  const g = A.porCodigo(codigo);
  if (g?.yo) abreGrupo(g.id);
  else ir({ vista: 'quien', codigo });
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
  F = N = R = null;
  if (AV?.donde !== 'quien') AV = null;
}

/** Abre el panel o, si ya hay uno abierto, cambia su contenido. */
function muestraHoja(html) {
  if (!app.classList.contains('hoja')) return abreHoja(html);
  hoja.innerHTML = html;
  hoja.scrollTop = 0;
}

// Arrastrar el panel por el asa: sigue al dedo y, al soltar, se cierra si iba hacia abajo
// con ganas o ha pasado de un tercio; si no, vuelve a su sitio.
let arrastre = null;
hoja.addEventListener('pointerdown', (ev) => {
  const asa = ev.target.closest('.grab');
  if (!asa) return;
  asa.setPointerCapture(ev.pointerId);
  arrastre = { y: ev.clientY, dy: 0, t: ev.timeStamp, v: 0 };
  hoja.style.transition = 'none';
});
hoja.addEventListener('pointermove', (ev) => {
  if (!arrastre) return;
  const crudo = ev.clientY - arrastre.y;
  const dy = crudo > 0 ? crudo : crudo / 6; // hacia arriba apenas cede
  const dt = ev.timeStamp - arrastre.t;
  if (dt > 0) arrastre.v = (dy - arrastre.dy) / dt;
  arrastre.dy = dy;
  arrastre.t = ev.timeStamp;
  hoja.style.transform = `translateY(${dy}px)`;
});
function sueltaHoja() {
  if (!arrastre) return;
  const { dy, v } = arrastre;
  arrastre = null;
  hoja.style.transition = '';
  hoja.style.transform = '';
  if (v > 0.5 || (v >= 0 && dy > hoja.offsetHeight / 3)) {
    haptico();
    cierraHoja();
  }
}
hoja.addEventListener('pointerup', sueltaHoja);
hoja.addEventListener('pointercancel', sueltaHoja);

function repintaHoja(html) {
  const arriba = hoja.scrollTop;
  hoja.innerHTML = html;
  hoja.scrollTop = arriba;
}

const hojaAvatar = () => `<div class="grab"></div><h1>Tu avatar</h1>${selectorAvatar(AV)}`;

/** Repinta el sitio donde se está eligiendo avatar, sin perder lo escrito. */
function pintaAvatar() {
  if (AV.donde === 'grupo') {
    leeGrupoNuevo();
    repintaHoja(hojaNuevoGrupo(N, AV));
  } else if (AV.donde === 'quien') {
    AV.nombre = $('#q-nombre')?.value ?? AV.nombre;
    refresca(false);
  } else repintaHoja(hojaAvatar());
}

let relojAviso;
let fotoDeshacer = null;
/** Aviso inferior. Con `foto` (estado anterior) ofrece "Deshacer" durante 4,5 s. */
function aviso(texto, foto = null) {
  fotoDeshacer = foto;
  avisoEl.innerHTML = `<span>${esc(texto)}</span>${foto ? '<button data-a="deshacer">Deshacer</button>' : ''}`;
  avisoEl.classList.add('ver');
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => avisoEl.classList.remove('ver'), foto ? AVISO_CON_DESHACER : AVISO_CORTO);
}

// ---------- Formularios ----------

function leeGasto() {
  const c = $('#f-concepto');
  if (F && c) F.concepto = c.value;
}

function leeGrupoNuevo() {
  if (!N) return;
  N.nombre = $('#ng-nombre')?.value ?? N.nombre;
  N.yo = $('#ng-yo')?.value ?? N.yo;
}

function anadePersona() {
  leeGrupoNuevo();
  const campo = $('#ng-persona');
  const nombre = campo.value.trim();
  if (!nombre) return false;
  if ([N.yo.trim(), ...N.otros].some((n) => n.toLowerCase() === nombre.toLowerCase())) {
    aviso('Esa persona ya está en la lista');
    return false;
  }
  N.otros.push(nombre);
  return true;
}

/** Tecla del teclado propio: coma decimal, dos decimales como máximo. */
function tecla(v) {
  let s = F.importe;
  if (v === 'b') s = s.slice(0, -1);
  else if (v === ',') {
    if (s.includes(',')) return;
    s = (s || '0') + ',';
  } else {
    const [enteros, decimales] = s.split(',');
    if (decimales !== undefined ? decimales.length >= 2 : enteros.length >= 6) return;
    s = s === '0' ? v : s + v;
  }
  F.importe = s;
  $('#f-importe').textContent = `${s || '0'} €`;
  $('#f-reparto').textContent = repartoTexto(F);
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
  demo: () => abreGrupo(A.cargaDemo()),
  deudas: () => abreHoja(hojaDeudas()),
  'ir-deuda': (v) => {
    cierraHoja();
    abreGrupo(v, 'saldos');
  },
  'nuevo-grupo': () => {
    N = { nombre: '', yo: A.ajuste('miNombre') ?? '', otros: [] };
    AV = avatarNuevo('grupo', A.ajuste('miAvatar') ?? null);
    abreHoja(hojaNuevoGrupo(N, AV));
  },
  'anadir-persona': () => {
    if (!anadePersona()) return;
    repintaHoja(hojaNuevoGrupo(N, AV));
    $('#ng-persona').focus();
  },
  'quitar-persona': (v) => {
    leeGrupoNuevo();
    N.otros.splice(Number(v), 1);
    repintaHoja(hojaNuevoGrupo(N, AV));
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
    const datos = { nombre: N.nombre.trim(), yo: N.yo.trim(), otros: [...N.otros], avatar: AV.avatar };
    if (!datos.nombre) return aviso('Pon un nombre al grupo');
    if (!datos.yo) return aviso('Pon tu nombre');
    const gid = A.creaGrupo(datos);
    A.ponAjuste('miNombre', datos.yo);
    cierraHoja();
    abreGrupo(gid);
    aviso('Grupo creado');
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
    ir({ vista: 'grupo', gid: g.id, pestana: 'gastos', filtro: null, q: '' }, { reemplaza: true });
    aviso('Ya estás dentro');
  },
  'soy-nuevo': () => {
    const g = A.porCodigo(V.codigo);
    const nombre = $('#q-nombre').value.trim();
    if (!nombre) return aviso('Escribe tu nombre');
    if (A.unirse(g.id, { nombre, avatar: AV?.avatar ?? null }).error) return aviso('Ya hay alguien con ese nombre. Elígelo en la lista');
    AV = null;
    ir({ vista: 'grupo', gid: g.id, pestana: 'gastos', filtro: null, q: '' }, { reemplaza: true });
    aviso('Ya estás dentro');
  },
  acceso: () => {
    A.ponAjuste('accesoVisto', true);
    ir({ vista: 'acceso' });
  },
  'no-acceso': () => {
    A.ponAjuste('accesoVisto', true);
    refresca(false);
  },
  'entrar-correo': () => aviso('Las cuentas llegan con la base de datos compartida'),
  'entrar-google': () => aviso('Las cuentas llegan con la base de datos compartida'),

  // Grupo
  atras,
  pestana: (v) => {
    if (v === V.pestana) return;
    const antes = PESTANAS.indexOf(V.pestana);
    ir({ pestana: v, antes: V.pestana }, { anim: PESTANAS.indexOf(v) > antes ? 'der' : 'izq', reemplaza: true });
    V.antes = null; // el indicador solo se desliza una vez
  },
  filtro: (v) => ir({ filtro: v || null }, { anim: false, reemplaza: true }),
  persona: (v) => {
    cierraHoja();
    ir({ vista: 'persona', persona: v });
  },
  pagar: (v) => {
    const foto = A.instantanea();
    const hecho = A.alternaPago(V.gid, v);
    refresca(false);
    if (hecho) aviso('Pago marcado', foto);
  },
  invitar: () => abreHoja(hojaInvitar(grupoActual())),
  wa: async () => {
    const texto = mensajeDe(grupoActual());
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
    F = { id: null, importe: '', concepto: '', pagador: g.yo, participantes: g.miembros.map((m) => m.id), categoria: 'ia', mas: false };
    abreHoja(hojaGasto(g, F));
  },
  editar: (v) => {
    const g = grupoActual();
    const x = g.gastos.find((y) => y.id === v);
    F = { id: x.id, importe: aTeclado(x.importe), concepto: x.concepto, pagador: x.pagador, participantes: [...x.participantes], categoria: x.categoria, mas: false };
    repintaHoja(hojaGasto(g, F));
    hoja.scrollTop = 0;
  },
  tecla,
  mas: () => {
    leeGasto();
    F.mas = !F.mas;
    repintaHoja(hojaGasto(grupoActual(), F));
  },
  fpaga: (v) => {
    leeGasto();
    F.pagador = v;
    repintaHoja(hojaGasto(grupoActual(), F));
  },
  fparte: (v) => {
    leeGasto();
    const g = grupoActual();
    const dentro = F.participantes.includes(v);
    F.participantes = g.miembros.map((m) => m.id).filter((id) => (id === v ? !dentro : F.participantes.includes(id)));
    repintaHoja(hojaGasto(g, F));
  },
  fcat: (v) => {
    leeGasto();
    F.categoria = v;
    repintaHoja(hojaGasto(grupoActual(), F));
  },
  guardar: () => {
    leeGasto();
    const importe = aCentimos(F.importe);
    if (!importe) return aviso('Pon un importe');
    if (!F.participantes.length) return aviso('Elige al menos una persona');
    const { id, pagador, participantes, categoria } = F;
    const datos = { concepto: F.concepto.trim() || 'Gasto sin nombre', importe, pagador, participantes, categoria };
    if (!id) Object.assign(V, { pestana: 'gastos', filtro: null, q: '' });
    cambia(id ? 'Gasto actualizado' : 'Gasto guardado', () => {
      A.guardaGasto(V.gid, datos, id);
      if (!id && !A.ajuste('primerGasto')) A.ponAjuste('primerGasto', true);
    }, { anim: !id });
  },
  detalle: (v) => {
    const g = grupoActual();
    abreHoja(hojaDetalle(g, A.cuentas(g), g.gastos.find((x) => x.id === v)));
  },
  // Eliminar pide una segunda comprobación; después sigue pudiéndose deshacer.
  eliminar: (v) => {
    const g = grupoActual();
    muestraHoja(hojaEliminar(g, g.gastos.find((x) => x.id === v)));
  },
  'eliminar-si': (v) => cambia('Gasto eliminado', () => A.eliminaGasto(V.gid, v)),
  restaurar: (v) => cambia('Gasto restaurado', () => A.restauraGasto(V.gid, v)),

  // Revisiones
  revisar: (v) => {
    const g = grupoActual();
    const x = g.gastos.find((y) => y.id === v);
    if (x.revision) return aviso('Ya está en revisión');
    R = { id: v, mensaje: '', quitar: null };
    muestraHoja(hojaRevision(g, x, R));
    $('#r-mensaje').focus({ preventScroll: true }); // se escribe el motivo directamente
  },
  rquitar: (v) => {
    const g = grupoActual();
    R.mensaje = $('#r-mensaje').value;
    R.quitar = R.quitar === v ? null : v;
    repintaHoja(hojaRevision(g, g.gastos.find((x) => x.id === R.id), R));
  },
  'enviar-revision': () => {
    const peticion = { mensaje: $('#r-mensaje').value.trim(), quitar: R.quitar };
    if (!peticion.mensaje && !peticion.quitar) {
      $('#r-mensaje').focus();
      return aviso('Escribe el motivo');
    }
    const id = R.id;
    cambia('Revisión pedida', () => A.pideRevision(V.gid, id, peticion));
  },
  aceptar: (v) => cambia('Cambio aplicado', () => A.aceptaCambio(V.gid, v)),
  dejar: (v) => cambia('Revisión cerrada', () => A.cierraRevision(V.gid, v)),

  // Común
  cerrar: cierraHoja,
  deshacer: () => {
    if (!fotoDeshacer) return;
    A.restaura(fotoDeshacer);
    refresca(false);
    aviso('Deshecho');
  },
};

// ---------- Eventos ----------

let gesto = null;
let reciénDeslizado = false;

document.addEventListener('click', (ev) => {
  if (reciénDeslizado) return;
  const b = ev.target.closest?.('[data-a]');
  if (!b || !acciones[b.dataset.a]) return;
  haptico();
  acciones[b.dataset.a](b.dataset.v);
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'q') {
    V.q = ev.target.value;
    const g = grupoActual();
    $('#lista').innerHTML = listaGastos(g, A.cuentas(g), V);
  } else if (ev.target.id === 'f-concepto') {
    F.concepto = ev.target.value;
    $('#f-resumen').textContent = resumen(grupoActual(), F);
  }
});

const AL_PULSAR_INTRO = { 'f-concepto': 'guardar', 'ng-persona': 'anadir-persona', 'un-enlace': 'entrar-enlace', 'q-nombre': 'soy-nuevo', 'r-mensaje': 'enviar-revision', 'ac-correo': 'entrar-correo' };
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && app.classList.contains('hoja')) return cierraHoja();
  if (ev.key !== 'Enter' || ev.isComposing) return;
  if (ev.target.id === 'q') return ev.target.blur();
  const accion = AL_PULSAR_INTRO[ev.target.id];
  if (accion) {
    ev.preventDefault();
    acciones[accion]();
  }
});

// Deslizar una fila de gasto: a la izquierda elimina, a la derecha pide revisión.
document.addEventListener('pointerdown', (ev) => {
  const fila = ev.target.closest('.sw .row');
  if (fila) gesto = { fila, x: ev.clientX, y: ev.clientY, dx: 0, activo: false };
});
document.addEventListener('pointermove', (ev) => {
  if (!gesto) return;
  const dx = ev.clientX - gesto.x;
  const dy = ev.clientY - gesto.y;
  if (!gesto.activo) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) gesto.activo = true;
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
  if (Math.abs(dx) <= UMBRAL_GESTO) return;
  if (!A.ajuste('gestoVisto')) A.ponAjuste('gestoVisto', true);
  acciones[dx < 0 ? 'eliminar' : 'revisar'](fila.dataset.v);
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
const codigo = parametros.get('g');
history.replaceState({ ...V }, '', location.pathname);
refresca(true);
if (codigo) abreCodigo(codigo);
else if (demo) abreGrupo(demo);

// Otra pestaña ha cambiado los datos: se repinta sin animación.
A.suscribe(() => {
  if (!app.classList.contains('hoja')) refresca(false);
});
