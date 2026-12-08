// Animación de entrada (SPEC 3.13): "TrikiTown" se escribe como en una máquina de escribir,
// se quedan la T y la k, chocan, la k pasa a K y aparece detrás el cuadrado del icono.
// Completa la primera vez (unos 3 s); después, solo el choque (menos de 1 s). Tocar la salta.
// Todo con Web Animations: los tiempos y curvas salen de tokens.css.

const css = getComputedStyle(document.documentElement);
const ms = (nombre) => parseFloat(css.getPropertyValue(nombre)) || 0;
/** Curva de tokens.css; si el navegador no entiende linear(), la de salida normal. */
function curva(nombre) {
  const v = css.getPropertyValue(nombre).trim();
  return v && CSS.supports('animation-timing-function', v) ? v : css.getPropertyValue('--ease-out').trim();
}

const T = {
  inicio: ms('--t-intro-inicio'),
  tecla: ms('--t-intro-tecla'),
  golpe: ms('--t-intro-golpe'),
  pausa: ms('--t-intro-pausa'),
  junta: ms('--t-intro-junta'),
  choque: ms('--t-intro-choque'),
  cuadro: ms('--t-intro-cuadro'),
  quieto: ms('--t-intro-quieto'),
  sale: ms('--t-intro-sale'),
  corta: ms('--t-intro-corta'),
};
const SALIDA = curva('--ease-out');
const MUELLE = curva('--ease-spring');
const VAIVEN = curva('--ease-in-out');

const PALABRA = [['T', 0], ['r', 0], ['i', 0], ['k', 0], ['i', 0], ['T', 1], ['o', 1], ['w', 1], ['n', 1]];
const espera = (t) => new Promise((r) => setTimeout(r, t));

/**
 * Pinta y anima la entrada dentro de `el` y lo quita al terminar.
 * @param {HTMLElement | null} el capa a pantalla completa (#intro)
 * @param {{ completa: boolean }} op completa la primera vez, corta las demás
 */
export async function intro(el, { completa }) {
  if (!el) return;
  el.innerHTML = `<div class="i-escena"><span class="i-cuadro"></span><span class="i-onda"></span>
    <span class="i-palabra">${PALABRA.map(([l, a]) => `<i class="${a ? 'a' : ''}">${l}</i>`).join('')}<span class="i-cursor"></span></span></div>`;
  el.classList.add('vivo');
  const escena = /** @type {HTMLElement} */ (el.querySelector('.i-escena'));
  const palabra = /** @type {HTMLElement} */ (el.querySelector('.i-palabra'));
  const letras = /** @type {HTMLElement[]} */ ([...palabra.querySelectorAll('i')]);
  const [t, k] = [letras[0], letras[3]];
  const otras = letras.filter((x) => x !== t && x !== k);
  const cursor = /** @type {HTMLElement} */ (el.querySelector('.i-cursor'));
  const cuadro = /** @type {HTMLElement} */ (el.querySelector('.i-cuadro'));
  const onda = /** @type {HTMLElement} */ (el.querySelector('.i-onda'));

  // Tocar salta la animación: lo que esté en marcha acaba ya y lo que falta dura 0.
  let salta = false;
  const vivas = new Set();
  const d = (x) => (salta ? 0 : x);
  /** @param {HTMLElement} nodo @param {Keyframe[]} frames @param {KeyframeAnimationOptions} op */
  const anima = (nodo, frames, op) => {
    const a = nodo.animate(frames, { fill: 'both', ...op, duration: d(Number(op.duration ?? 0)), delay: d(op.delay ?? 0) });
    vivas.add(a);
    a.finished.catch(() => {}).finally(() => vivas.delete(a));
    return a;
  };
  const acaba = (a) => a.finished.catch(() => {});
  el.addEventListener('pointerdown', () => {
    salta = true;
    for (const a of [...vivas]) a.finish();
  }, { once: true });

  // La medida de las letras necesita la tipografía cargada (sin esperar más de medio segundo).
  await Promise.race([document.fonts?.load(`600 ${getComputedStyle(palabra).fontSize} Sora`), espera(500)]).catch(() => {});

  /** Deja solo la T y la k juntas; devuelve dónde estaba cada letra antes (para animar desde ahí). */
  function junta() {
    const antes = letras.map((x) => x.getBoundingClientRect());
    otras.forEach((x) => x.classList.add('fuera'));
    return letras.map((x, i) => {
      const r = x.getBoundingClientRect();
      return { dx: antes[i].left - r.left, dy: antes[i].top - r.top };
    });
  }
  /** La k pasa a K del color de marca; devuelve cuánto se ha movido cada letra para que no salte. */
  function mayuscula() {
    const antes = [t.getBoundingClientRect().left, k.getBoundingClientRect().left];
    k.textContent = 'K';
    k.classList.add('a');
    palabra.classList.add('logo');
    return [antes[0] - t.getBoundingClientRect().left, antes[1] - k.getBoundingClientRect().left];
  }
  async function fuera() {
    anima(escena, [{ transform: 'none' }, { transform: 'scale(1.06)' }], { duration: T.sale, easing: SALIDA });
    await acaba(anima(el, [{ opacity: 1 }, { opacity: 0 }], { duration: T.sale, easing: SALIDA }));
    el.remove();
  }

  // Con "reducir movimiento": el logotipo quieto y un fundido, sin desplazamientos.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    junta();
    mayuscula();
    cursor.remove();
    el.classList.add('quieto');
    await espera(T.quieto * 2);
    await acaba(anima(el, [{ opacity: 1 }, { opacity: 0 }], { duration: T.sale }));
    el.remove();
    return;
  }

  let choque = 3; // px que la T y la K se empujan al chocar
  if (completa) {
    // 1. Máquina de escribir: cada letra cae con un golpe y un pelín torcida; el cursor la sigue.
    await espera(d(T.inicio));
    for (const letra of letras) {
      const giro = (Math.random() * 3 - 1.5).toFixed(2);
      anima(letra, [
        { opacity: 0, transform: `translateY(.09em) scale(1.16) rotate(${giro}deg)` },
        { opacity: 1, transform: 'none' },
      ], { duration: T.golpe, easing: SALIDA });
      cursor.style.transform = `translateX(${letra.offsetLeft + letra.offsetWidth + 2}px)`;
      await espera(d(T.tecla + (Math.random() * 30 - 15)));
    }
    // 2. Pausa para leer la palabra, con el cursor parpadeando.
    anima(cursor, [{ opacity: 1 }, { opacity: 0 }], { duration: T.pausa / 2, iterations: 2, direction: 'alternate', easing: 'steps(1, end)' });
    await espera(d(T.pausa));
    cursor.remove();
    // 3. Las demás letras se van; la T y la k vuelan una hacia la otra.
    const desde = junta();
    const ti = letras.indexOf(t);
    otras.forEach((x) => {
      const i = letras.indexOf(x);
      const { dx, dy } = desde[i];
      anima(x, [
        { opacity: 1, transform: `translate(${dx}px, ${dy}px)`, filter: 'blur(0)' },
        { opacity: 0, transform: `translate(${dx}px, ${dy - 8}px) scale(.6)`, filter: 'blur(6px)' },
      ], { duration: T.junta * 0.55, delay: Math.abs(i - ti) * 18, easing: SALIDA });
    });
    const vuela = (x, empuje) => anima(x, [
      { transform: `translateX(${desde[letras.indexOf(x)].dx}px)` },
      { transform: `translateX(${empuje}px)` },
    ], { duration: T.junta, easing: VAIVEN });
    vuela(t, choque);
    await acaba(vuela(k, -choque));
  } else {
    // Versión corta: la T y la K llegan desde los lados y chocan.
    junta();
    cursor.remove();
    mayuscula();
    const sep = parseFloat(getComputedStyle(palabra).fontSize) * 0.55;
    choque = 2;
    const llega = (x, desdeX, empuje) => anima(x, [
      { opacity: 0, transform: `translateX(${desdeX}px)` },
      { opacity: 1, transform: `translateX(${desdeX * 0.7}px)`, offset: 0.3 },
      { opacity: 1, transform: `translateX(${empuje}px)` },
    ], { duration: T.corta, easing: VAIVEN });
    llega(t, -sep, choque);
    await acaba(llega(k, sep, -choque));
  }

  // 4. Choque: rebotan, la k se hace K, sale una onda y aparece el cuadrado detrás.
  const [mt, mk] = completa ? mayuscula() : [0, 0];
  anima(t, [
    { opacity: 1, transform: `translateX(${choque + mt}px)` },
    { opacity: 1, transform: `translateX(${-choque}px) scaleX(.94)`, offset: 0.3 },
    { opacity: 1, transform: 'none' },
  ], { duration: T.choque, easing: MUELLE });
  anima(k, [
    { opacity: 1, transform: `translateX(${-choque + mk}px) scale(1.2)` },
    { opacity: 1, transform: 'none' },
  ], { duration: T.choque, easing: MUELLE });
  anima(onda, [{ opacity: 0.55, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.9)' }], { duration: T.choque, easing: SALIDA });
  await acaba(anima(cuadro, [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 1, transform: 'none' }], { duration: T.cuadro, delay: 60, easing: MUELLE }));
  await espera(d(completa ? T.quieto : T.quieto / 3));

  // 5. El icono se acerca un poco y se funde con la app.
  await fuera();
}
