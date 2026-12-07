// Acceso: entrar o crear cuenta con correo y contraseña, o con Google.
// La contraseña viaja directa al servidor de cuentas, que la guarda cifrada: la app no la conserva.
import * as A from '../../lib/almacen.js';
import { esc, icono, I } from '../../ui/html.js';

/** @param {{ modo: 'entrar'|'crear', correo: string }} C lo que lleva puesto la pantalla */
export function pintaAcceso(C) {
  const n = A.nube();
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
    <button class="btn alto" data-a="entrar-google">Continuar con Google</button>
    <button class="enlace" data-a="ac-modo">${crear ? 'Ya tengo cuenta' : 'No tengo cuenta: crear una'}</button>
    ${crear ? '' : '<button class="enlace" data-a="olvido">He olvidado mi contraseña</button>'}
    <p class="mut">${crear ? 'Te enviaremos un correo para confirmar que es tuyo. ' : ''}Nadie puede ver tu contraseña, tampoco quien lleva la app. Los grupos que ya tienes en este dispositivo pasan a tu cuenta. <a class="acc" href="privacidad.html">Política de privacidad</a>.</p></div>`;
}
