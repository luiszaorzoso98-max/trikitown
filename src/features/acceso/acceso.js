// Acceso: entrar o crear cuenta con correo y contraseña, o con Google.
// La contraseña viaja directa al servidor de cuentas, que la guarda cifrada: la app no la conserva.
import * as A from '../../lib/almacen.js?v=0.7.15';
import { esc, icono, I } from '../../ui/html.js?v=0.7.15';

// Botón de Google: así Google enseña la web de TrikiTown y no la dirección del servidor de cuentas.
// Su script solo se carga cuando se abre esta pantalla. El identificador del cliente es público.
const CLIENTE_GOOGLE = '275260788645-bhuuv2m4svkuahad58ppa0tgeo4tge1k.apps.googleusercontent.com';
/** @type {Promise<any>|null} */
let cargando = null;

function cargaGoogle() {
  cargando ??= new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (globalThis.google?.accounts?.id ? ok(globalThis.google.accounts.id) : mal(new Error('Google no responde')));
    s.onerror = () => {
      cargando = null;
      s.remove();
      mal(new Error('Google no responde'));
    };
    document.head.append(s);
  });
  return cargando;
}

async function resumen(texto) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Cambia el botón propio de la pantalla de acceso por el de Google. Si Google no carga, se queda el propio,
 * que pasa por la página del servidor de cuentas.
 * @param {HTMLElement|null} caja el `#g-boton` recién pintado
 * @param {(token: string, nonce: string) => void} alEntrar recibe el comprobante de Google
 */
export async function montaGoogle(caja, alEntrar) {
  if (!caja || caja.dataset.listo) return;
  caja.dataset.listo = '1';
  try {
    const id = await cargaGoogle();
    const nonce = crypto.randomUUID();
    const nonceResumido = await resumen(nonce);
    if (!caja.isConnected) return;
    id.initialize({ client_id: CLIENTE_GOOGLE, nonce: nonceResumido, callback: (r) => alEntrar(r.credential, nonce), ux_mode: 'popup', itp_support: true, use_fedcm_for_button: true });
    const ancho = Math.min(400, Math.max(200, Math.round(caja.getBoundingClientRect().width)));
    caja.replaceChildren();
    id.renderButton(caja, { type: 'standard', theme: document.documentElement.dataset.tema === 'claro' ? 'outline' : 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'center', locale: 'es', width: ancho });
  } catch {
    // Sin conexión con Google o bloqueado: sigue el botón propio.
  }
}

/**
 * Primera vez en el dispositivo (SPEC 7): Google, correo o seguir como invitado, sin botón de volver.
 * @param {{ modo: 'entrar'|'crear', correo: string }} C
 */
function bienvenida(C) {
  const crear = C.modo === 'crear';
  return `<div class="scroll bienvenida"><div class="wm grande" aria-label="TrikiTown">Triki<span>Town</span></div>
    <div><h1 class="titulo">Entra para empezar</h1><p class="mut peq">Con una cuenta tienes tus grupos en cualquier móvil y no los pierdes si lo cambias.</p></div>
    <div class="g-boton" id="g-boton"><button class="btn alto" data-a="entrar-google">Continuar con Google</button></div>
    <div class="o mut">o con tu correo</div>
    <div class="col"><input class="inp" id="ac-correo" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" aria-label="Correo" placeholder="tu@correo.com" value="${esc(C.correo)}">
      <input class="inp" id="ac-clave" type="password" autocomplete="${crear ? 'new-password' : 'current-password'}" aria-label="Contraseña" placeholder="${crear ? 'Contraseña (mínimo 8 caracteres)' : 'Contraseña'}" maxlength="72">
      <button class="btn pri alto" data-a="entrar-correo">${crear ? 'Crear cuenta' : 'Entrar'}</button></div>
    <div class="fila entre"><button class="enlace" data-a="ac-modo">${crear ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>${crear ? '' : '<button class="enlace" data-a="olvido">He olvidado la contraseña</button>'}</div>
    <div class="col invitado"><button class="btn alto" data-a="invitado">Seguir como invitado</button>
      <p class="mut centro">Puedes entrar con tu cuenta cuando quieras desde Ajustes.</p></div>
    <p class="mut">Nadie puede ver tu contraseña, tampoco quien lleva la app. <a class="acc" href="privacidad.html">Política de privacidad</a>.</p></div>`;
}

/** @param {{ modo: 'entrar'|'crear', correo: string, primera?: boolean }} C lo que lleva puesto la pantalla */
export function pintaAcceso(C) {
  const n = A.nube();
  if (C.primera && !(n.usuario && !n.usuario.anonimo)) return bienvenida(C);
  const cabecera = `<div class="fila"><button class="round" data-a="atras" aria-label="Volver">${icono(I.atras)}</button><div class="wm" aria-label="TrikiTown">Triki<span>Town</span></div></div>`;
  if (n.usuario && !n.usuario.anonimo) {
    return `<div class="scroll">${cabecera}
      <div><h1 class="titulo">Ya has entrado</h1><p class="mut peq">Tu cuenta es ${esc(n.usuario.correo ?? '')}. Tus grupos se guardan en ella.</p></div>
      <button class="btn pri alto" data-a="atras">Volver</button></div>`;
  }
  const crear = C.modo === 'crear';
  return `<div class="scroll">${cabecera}
    <div><h1 class="titulo">${crear ? 'Crea tu cuenta' : 'Entra con tu cuenta'}</h1><p class="mut peq">Con una cuenta tienes tus grupos en cualquier dispositivo y no los pierdes si cambias de móvil.</p></div>
    <div class="col"><input class="inp" id="ac-correo" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" aria-label="Correo" placeholder="tu@correo.com" value="${esc(C.correo)}">
      <input class="inp" id="ac-clave" type="password" autocomplete="${crear ? 'new-password' : 'current-password'}" aria-label="Contraseña" placeholder="${crear ? 'Contraseña (mínimo 8 caracteres)' : 'Contraseña'}" maxlength="72">
      <button class="btn pri alto" data-a="entrar-correo">${crear ? 'Crear cuenta' : 'Entrar'}</button></div>
    <div class="g-boton" id="g-boton"><button class="btn alto" data-a="entrar-google">Continuar con Google</button></div>
    <button class="enlace" data-a="ac-modo">${crear ? 'Ya tengo cuenta' : 'No tengo cuenta: crear una'}</button>
    ${crear ? '' : '<button class="enlace" data-a="olvido">He olvidado mi contraseña</button>'}
    <p class="mut">${crear ? 'Te enviaremos un correo para confirmar que es tuyo. ' : ''}Nadie puede ver tu contraseña, tampoco quien lleva la app. Los grupos que ya tienes en este dispositivo pasan a tu cuenta. <a class="acc" href="privacidad.html">Política de privacidad</a>.</p></div>`;
}
