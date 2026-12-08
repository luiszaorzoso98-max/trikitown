// Animación de entrada (SPEC 3.13), variante A del comparador elegida por Luis:
// "TrikiTown" se escribe centrado como en una máquina de escribir, las demás letras caen por gravedad,
// la T y la k se aceleran y chocan con un clic, la k pasa a K y aparece detrás el cuadrado del icono.
// Completa la primera vez (unos 3 s); después, solo el choque (menos de 1 s). Tocar la salta.
// Todo se mueve con muelles y gravedad en cada fotograma; los tiempos entre fases salen de tokens.css.

const css = getComputedStyle(document.documentElement);
const ms = (nombre) => parseFloat(css.getPropertyValue(nombre)) || 0;
const T = {
  inicio: ms('--t-intro-inicio'),
  tecla: ms('--t-intro-tecla'),
  pausa: ms('--t-intro-pausa'),
  junta: ms('--t-intro-junta'),
  vuelo: ms('--t-intro-vuelo'),
  quieto: ms('--t-intro-quieto'),
  sale: ms('--t-intro-sale'),
  corta: ms('--t-intro-corta'),
};
const SALIDA = css.getPropertyValue('--ease-out').trim();

const PALABRA = [['T', 0], ['r', 0], ['i', 0], ['k', 0], ['i', 0], ['T', 1], ['o', 1], ['w', 1], ['n', 1]];
const reloj = (t) => new Promise((r) => setTimeout(r, t));
const acelera = (t) => t * t * t;

/**
 * Motor mínimo: tareas que avanzan cada fotograma con el tiempo transcurrido y devuelven true al acabar.
 * Al pararlo, lo pendiente termina ya y lo nuevo termina al momento (así "saltar" no deja nada colgado).
 * @param {() => void} pinta
 */
function motor(pinta) {
  /** @type {Set<{ fn: (dt: number) => boolean | void, ok: () => void }>} */
  const tareas = new Set();
  let ultimo = performance.now();
  let parado = false;
  const tick = (/** @type {number} */ ahora) => {
    if (parado) return;
    const dt = Math.min(0.034, (ahora - ultimo) / 1000);
    ultimo = ahora;
    for (const t of [...tareas]) if (t.fn(dt)) (tareas.delete(t), t.ok());
    pinta();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  /** @param {(dt: number) => boolean | void} fn */
  const tarea = (fn) => (parado ? Promise.resolve() : new Promise((ok) => tareas.add({ fn, ok })));
  return {
    tarea,
    espera: (/** @type {number} */ t) => {
      let v = 0;
      return tarea((dt) => (v += dt * 1000) >= t);
    },
    para() {
      parado = true;
      for (const t of tareas) t.ok();
      tareas.clear();
    },
  };
}

// ---------- Sonido y vibración del choque ----------
// Sin un toque previo el navegador no deja sonar ni vibrar (y avisa con un error): solo si ya se ha tocado.
let audio = null;
function clic() {
  if (!navigator.userActivation?.hasBeenActive) return;
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    const n = Math.round(audio.sampleRate * 0.04);
    const buf = audio.createBuffer(1, n, audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.09));
    const ruido = audio.createBufferSource();
    ruido.buffer = buf;
    const filtro = audio.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = 3200;
    filtro.Q.value = 1.2;
    const g = audio.createGain();
    g.gain.value = 0.7;
    ruido.connect(filtro).connect(g).connect(audio.destination);
    ruido.start(t0);
    const golpe = audio.createOscillator();
    const gg = audio.createGain();
    golpe.frequency.setValueAtTime(170, t0);
    golpe.frequency.exponentialRampToValueAtTime(60, t0 + 0.09);
    gg.gain.setValueAtTime(0.5, t0);
    gg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
    golpe.connect(gg).connect(audio.destination);
    golpe.start(t0);
    golpe.stop(t0 + 0.11);
  } catch {
    /* sin audio */
  }
  navigator.vibrate?.(12);
}

/**
 * Pinta y anima la entrada dentro de `el` y lo quita al terminar.
 * @param {HTMLElement | null} el capa a pantalla completa (#intro)
 * @param {{ completa: boolean }} op completa la primera vez, corta las demás
 */
export async function intro(el, { completa }) {
  if (!el) return;
  el.innerHTML = '<div class="i-escena"><span class="i-cuadro"></span></div>';
  el.classList.add('vivo');
  const escena = /** @type {HTMLElement} */ (el.firstElementChild);
  const W = el.clientWidth || innerWidth;
  const H = el.clientHeight || innerHeight;
  // El tamaño de tokens.css, algo menor si la pantalla es muy estrecha.
  const fs = Math.round(Math.min(ms('--fs-intro') || 46, W * 0.135));
  escena.style.setProperty('--fs-intro', `${fs}px`);
  const peso = css.getPropertyValue('--fw-intro').trim() || '800';

  // La medida de las letras necesita la tipografía cargada (sin esperar más de medio segundo).
  await Promise.race([document.fonts?.load(`${peso} ${fs}px Sora`), reloj(500)]).catch(() => {});
  const medidor = /** @type {CanvasRenderingContext2D} */ (document.createElement('canvas').getContext('2d'));
  medidor.font = `${peso} ${fs}px Sora`;
  const espacio = (parseFloat(css.getPropertyValue('--ls-logo')) || 0) * fs;
  const ancho = (/** @type {string} */ ch) => medidor.measureText(ch).width + espacio;

  // ---------- Escena ----------
  const total = PALABRA.reduce((a, [c]) => a + ancho(String(c)), 0);
  const arriba = H / 2 - fs * 0.54;
  let x = W / 2 - total / 2;
  const letras = PALABRA.map(([ch, a]) => {
    const nodo = document.createElement('span');
    nodo.className = `i-l${a ? ' a' : ''}`;
    nodo.textContent = String(ch);
    escena.append(nodo);
    const L = { el: nodo, w: ancho(String(ch)), x, y: arriba, base: arriba, r: 0, sx: 1, sy: 1, o: 0, lift: 0 };
    x += L.w;
    return L;
  });
  const [t, k] = [letras[0], letras[3]];
  const otras = letras.filter((L) => L !== t && L !== k);
  // Posición final del logotipo: la K pisa un poco la T, como en el icono.
  const solape = fs * 0.05;
  const anchoLogo = ancho('T') + ancho('K') - solape;
  const fin = { t: W / 2 - anchoLogo / 2, k: W / 2 - anchoLogo / 2 + ancho('T') - solape };
  const lado = fs * 2.3;
  const cuadro = { el: /** @type {HTMLElement} */ (escena.firstElementChild), x: W / 2 - lado / 2, y: H / 2 - lado / 2, s: 0.62, o: 0 };
  const estado = { linea: 0, camX: 0, camY: 0 };

  const pinta = () => {
    escena.style.transform = `translate(${estado.camX}px, ${estado.camY}px)`;
    for (const L of letras) {
      const s = 1 + L.lift * 0.22;
      L.el.style.transform = `translate(${L.x + estado.linea}px, ${L.y}px) rotate(${L.r}deg) scale(${L.sx * s}, ${L.sy * s})`;
      L.el.style.opacity = String(L.o);
      L.el.style.filter = `drop-shadow(0 ${1 + L.lift * 18}px ${1.5 + L.lift * 16}px rgb(0 0 0 / ${0.75 - L.lift * 0.3}))`;
    }
    cuadro.el.style.transform = `translate(${cuadro.x}px, ${cuadro.y}px) scale(${cuadro.s})`;
    cuadro.el.style.opacity = String(cuadro.o);
  };
  const M = motor(pinta);

  // ---------- Movimientos ----------
  /** Muelle: k rigidez, c amortiguación. Sigue desde la velocidad que traiga la propiedad; uno nuevo releva al anterior. */
  function muelle(o, prop, a, { k: rigidez = 400, c = 26, v = undefined } = {}) {
    const vk = `v_${prop}`;
    if (v !== undefined) o[vk] = v;
    o[vk] ??= 0;
    const id = (o[`t_${prop}`] = Symbol(prop));
    return M.tarea((dt) => {
      if (o[`t_${prop}`] !== id) return true;
      const h = dt / 6;
      for (let i = 0; i < 6; i++) {
        o[vk] += (-rigidez * (o[prop] - a) - c * o[vk]) * h;
        o[prop] += o[vk] * h;
      }
      if (Math.abs(o[prop] - a) < 0.01 && Math.abs(o[vk]) < 0.05) {
        o[prop] = a;
        o[vk] = 0;
        return true;
      }
    });
  }
  /** De un valor a otro en `duracion` ms con una curva. */
  function tramo(o, prop, a, duracion, curva = acelera) {
    const desde = o[prop];
    let q = 0;
    const id = (o[`t_${prop}`] = Symbol(prop));
    return M.tarea((dt) => {
      if (o[`t_${prop}`] !== id) return true;
      q = Math.min(1, q + (dt * 1000) / duracion);
      o[prop] = desde + (a - desde) * curva(q);
      return q >= 1;
    });
  }
  /** Caída libre con giro; acaba al salir por abajo. */
  function cae(o, { vx = 0, vy = -200, vr = 0, g = 2600 }) {
    return M.tarea((dt) => {
      vy += g * dt;
      o.x += vx * dt;
      o.y += vy * dt;
      o.r += vr * dt;
      if (o.y > H * 0.25 + arriba) o.o = Math.max(0, o.o - dt * 5);
      return o.y > H || o.o <= 0;
    });
  }
  /** La pantalla tiembla un instante con el choque. */
  function tiembla(amplitud) {
    let q = 0;
    return M.tarea((dt) => {
      q += dt;
      const d = amplitud * Math.exp(-q * 16);
      estado.camX = d * Math.sin(q * 95);
      estado.camY = d * Math.cos(q * 71) * 0.6;
      if (q > 0.45) {
        estado.camX = estado.camY = 0;
        return true;
      }
    });
  }
  /** Tecla: la letra cae sobre el papel con un golpe y queda un pelín torcida, como en una máquina de verdad. */
  function tecla(L) {
    Object.assign(L, { o: 1, y: L.base - fs * 0.14, sx: 0.92, sy: 1.12, lift: 0.35, r: Math.random() * 4 - 2 });
    muelle(L, 'y', L.base + (Math.random() * 1.2 - 0.6), { k: 1400, c: 38 });
    muelle(L, 'sx', 1, { k: 900, c: 22 });
    muelle(L, 'sy', 1, { k: 900, c: 22 });
    muelle(L, 'lift', 0, { k: 900, c: 50 });
    muelle(L, 'r', L.r * 0.3, { k: 600, c: 30 });
  }
  function aplasta(L) {
    Object.assign(L, { sx: 0.84, sy: 1.1 });
    muelle(L, 'sx', 1, { k: 700, c: 13 });
    muelle(L, 'sy', 1, { k: 700, c: 13 });
  }
  /** Choque: clic, temblor, la k se hace K, rebotan a su sitio y aparece el cuadrado detrás. */
  async function choque() {
    k.el.textContent = 'K';
    k.el.classList.add('a');
    for (const L of [t, k]) L.el.classList.add('logo');
    clic();
    tiembla(4);
    aplasta(t);
    aplasta(k);
    muelle(t, 'x', fin.t, { k: 520, c: 16, v: -160 });
    muelle(k, 'x', fin.k, { k: 520, c: 16, v: 160 });
    for (const L of [t, k]) {
      muelle(L, 'lift', 0, { k: 900, c: 40 });
      muelle(L, 'r', 0, { k: 600, c: 30 });
    }
    tramo(cuadro, 'o', 1, 90, (q) => q);
    await muelle(cuadro, 's', 1, { k: 420, c: 19 });
  }

  // ---------- Salida ----------
  /** @type {Promise<void> | null} */
  let saliendo = null;
  const fuera = () =>
    (saliendo ??= (async () => {
      escena.animate([{ scale: 1 }, { scale: 1.06 }], { duration: T.sale, easing: SALIDA, fill: 'forwards' });
      await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.sale, easing: SALIDA, fill: 'forwards' }).finished.catch(() => {});
      M.para();
      el.remove();
    })());
  // Tocar salta la animación: se funde ya.
  el.addEventListener('pointerdown', () => fuera(), { once: true });

  // Con "reducir movimiento": el logotipo quieto y un fundido, sin desplazamientos.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    k.el.textContent = 'K';
    k.el.classList.add('a');
    for (const L of [t, k]) Object.assign(L, { o: 1 });
    Object.assign(t, { x: fin.t });
    Object.assign(k, { x: fin.k });
    Object.assign(cuadro, { o: 1, s: 1 });
    for (const L of [t, k]) L.el.classList.add('logo');
    await M.espera(T.quieto * 2);
    return fuera();
  }

  if (completa) {
    // 1. Máquina de escribir: lo escrito queda siempre centrado y crece por igual a los dos lados.
    await M.espera(T.inicio);
    estado.linea = (total - t.w) / 2;
    let escrito = 0;
    for (const L of letras) {
      escrito += L.w;
      tecla(L);
      muelle(estado, 'linea', (total - escrito) / 2, { k: 900, c: 30 });
      await M.espera(T.tecla + (Math.random() * 22 - 11));
    }
    await muelle(estado, 'linea', 0, { k: 900, c: 30 });
    await M.espera(T.pausa);
    // 2. Las demás letras caen; la T y la k se levantan del papel.
    for (const o of otras) {
      const hacia = (o.x - W / 2) / W;
      cae(o, { vx: hacia * 260, vy: -260 - Math.random() * 160, vr: (Math.random() * 2 - 1) * 420 });
    }
    for (const L of [t, k]) muelle(L, 'lift', 1, { k: 320, c: 22 });
    await M.espera(T.junta);
    // 3. La T y la k se aceleran una hacia la otra hasta chocar.
    await Promise.all([tramo(t, 'x', fin.t + 3, T.vuelo), tramo(k, 'x', fin.k - 3, T.vuelo)]);
  } else {
    // Versión corta: la T y la K llegan desde los lados y chocan.
    const separa = fs * 0.9;
    Object.assign(t, { x: fin.t - separa, lift: 1 });
    Object.assign(k, { x: fin.k + separa, lift: 1 });
    tramo(t, 'o', 1, T.corta * 0.3, (q) => q);
    tramo(k, 'o', 1, T.corta * 0.3, (q) => q);
    await Promise.all([tramo(t, 'x', fin.t + 2, T.corta), tramo(k, 'x', fin.k - 2, T.corta)]);
  }
  await choque();
  await M.espera(completa ? T.quieto : T.quieto / 3);
  await fuera();
}
