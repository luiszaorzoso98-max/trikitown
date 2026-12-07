// Acceso: entrar con correo o con Google, sin contraseña.
// La pantalla está hecha; las cuentas se activan al conectar la base de datos (fase 3).
import { icono, I } from '../../ui/html.js';

export function pintaAcceso() {
  return `<div class="scroll">
    <div class="fila"><button class="round" data-a="atras" aria-label="Volver">${icono(I.atras)}</button><div class="wm" aria-label="TrikiTown">Triki<span>Town</span></div></div>
    <div><h1 class="titulo">Guarda tu acceso</h1><p class="mut peq">Con una cuenta tienes tus grupos en cualquier dispositivo. Sin contraseña: te enviamos un enlace al correo.</p></div>
    <div class="col"><input class="inp" id="ac-correo" type="email" inputmode="email" autocomplete="email" autocapitalize="off" aria-label="Correo" placeholder="tu@correo.com">
      <button class="btn pri alto" data-a="entrar-correo">Enviarme el enlace</button></div>
    <button class="btn alto" data-a="entrar-google">Continuar con Google</button>
    <p class="mut">Ahora mismo estás como invitado: tus grupos viven solo en este navegador.</p></div>`;
}
