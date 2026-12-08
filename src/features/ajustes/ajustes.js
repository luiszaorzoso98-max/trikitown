// Ajustes: perfil, cuenta, apariencia y datos de este dispositivo.
import * as A from '../../lib/almacen.js';
import { esc, avatar, icono, I } from '../../ui/html.js';
import { selectorAvatar } from '../../lib/avatares.js';
import { instalada } from '../instalar/instalar.js';

export const VERSION = '0.3.5';
/** Cuánto color lleva el halo: valor de --glow en tokens.css para cada opción. */
export const BRILLOS = [['0%', 'Apagado'], ['16%', 'Suave'], ['30%', 'Vivo']];
export const BRILLO_NORMAL = '16%';

const opciones = (accion, lista, elegido) =>
  `<div class="wrap">${lista.map(([v, n]) => `<button class="chip ${v === elegido ? 'on' : ''}" data-a="${accion}" data-v="${v}" aria-pressed="${v === elegido}">${n}</button>`).join('')}</div>`;

function cuenta() {
  const n = A.nube();
  if (!n.activa) return '<div class="card aire"><p class="mut peq">No hay conexión con el servidor de cuentas.</p></div>';
  const estado = n.fallo ? 'Sin conexión: los cambios se subirán al volver.' : n.pendiente ? 'Subiendo cambios…' : 'Todo guardado.';
  if (!n.usuario || n.usuario.anonimo) {
    return `<div class="card aire"><div><div class="t">Estás como invitado</div>
      <p class="mut peq">Tus grupos se guardan, pero solo puedes abrirlos desde este dispositivo. Con una cuenta los tienes en cualquiera y no los pierdes si cambias de móvil.</p></div>
      <button class="btn pri fijo" data-a="acceso">Entrar o crear cuenta</button><p class="mut">${estado}</p></div>`;
  }
  return `<div class="card aire"><div><div class="t">${esc(n.usuario.correo ?? 'Cuenta')}</div><p class="mut peq">${estado}</p></div>
    <div class="botones"><input class="inp" id="aj-clave" type="password" autocomplete="new-password" aria-label="Contraseña nueva" placeholder="Contraseña nueva" minlength="8" maxlength="72"><button class="btn fijo" data-a="cambiar-clave">Cambiar</button></div>
    <p class="mut">Mínimo 8 caracteres. Nadie puede ver tu contraseña, tampoco quien lleva la app.</p>
    <button class="btn fijo" data-a="salir">Cerrar sesión</button></div>`;
}

/** @param {{ avatar: string|null, cat: string, abierto: boolean, nombre: string }} AV el perfil que se está editando */
export function pintaAjustes(AV) {
  const brillo = A.ajuste('brillo') ?? BRILLO_NORMAL;
  const vibra = A.ajuste('vibra') === false ? 'no' : 'si';
  return `<div class="scroll">
    <div class="fila"><button class="round" data-a="atras" aria-label="Volver">${icono(I.atras)}</button><h1 class="titulo">Ajustes</h1></div>
    <div class="col"><div class="sec">Tu perfil</div>
      <div class="yo"><button class="elige" data-a="av-abrir" aria-label="Elegir tu avatar" aria-expanded="${AV.abierto}">${avatar({ nombre: AV.nombre || '?', color: 1, avatar: AV.avatar }, 44)}</button>
        <input class="inp" id="aj-nombre" aria-label="Tu nombre" placeholder="Tu nombre" maxlength="30" autocomplete="off" value="${esc(AV.nombre)}"><button class="btn fijo" data-a="aj-nombre">Guardar</button></div>
      ${AV.abierto ? selectorAvatar(AV) : '<p class="mut">Es el nombre y el avatar que se proponen al crear un grupo o al entrar en uno.</p>'}</div>
    <div class="col"><div class="sec">Tu cuenta</div>${cuenta()}</div>
    <div class="col"><div class="sec">Apariencia</div>
      <div class="card aire"><div class="t">Brillo de color</div>${opciones('aj-brillo', BRILLOS, brillo)}
        <div class="t">Vibración al tocar</div>${opciones('aj-vibra', [['si', 'Sí'], ['no', 'No']], vibra)}
        <p class="mut">La vibración depende del móvil: en algunos no se nota.</p></div></div>
    ${instalada() ? '' : '<div class="col"><div class="sec">App</div><button class="btn fijo" data-a="guia">Instalar la app en el móvil</button></div>'}
    <div class="col"><div class="sec">Datos</div>
      <button class="btn fijo" data-a="demo">Ver el grupo de ejemplo</button>
      <button class="btn fijo aviso" data-a="borrar-datos">Borrar los datos de este dispositivo</button></div>
    <a class="enlace centro" href="privacidad.html">Política de privacidad</a>
    <p class="mut centro">TrikiTown ${VERSION}</p></div>`;
}

export function hojaBorrarDatos() {
  const cuenta = A.nube().usuario && !A.nube().usuario.anonimo;
  return `<div class="grab"></div><h1>¿Borrar los datos de este dispositivo?</h1>
    <p class="mut peq">${cuenta
      ? 'Se cierra tu sesión y se quitan de aquí tus grupos. Siguen guardados en tu cuenta: vuelven al entrar otra vez.'
      : 'Estás como invitado: si borras, pierdes el acceso a tus grupos desde este dispositivo y solo podrás volver con el enlace de cada uno. El resto de personas los sigue viendo.'}</p>
    <div class="botones"><button class="btn" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="borrar-si">Borrar</button></div>`;
}
