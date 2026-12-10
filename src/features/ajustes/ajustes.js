// Ajustes: perfil, cuenta, apariencia y datos de este dispositivo.
import * as A from '../../lib/almacen.js?v=0.7.22';
import { esc, avatar, icono, I } from '../../ui/html.js?v=0.7.22';
import { selectorAvatar } from '../../lib/avatares.js?v=0.7.22';
import { instalada, esIOS } from '../instalar/instalar.js?v=0.7.22';
import * as Av from '../../lib/avisos.js?v=0.7.22';
import { formato, conSigno } from '../../domain/dinero.js?v=0.7.22';

export const VERSION = '0.7.22';
/** Cuánto color lleva el halo: valor de --glow en tokens.css para cada opción. */
export const TEMAS = [['oscuro', 'Oscuro'], ['claro', 'Claro'], ['auto', 'Automático']];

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

/** Ejemplo de aviso para cada formato (importes en céntimos), con el mismo texto que manda el servidor. */
const EJEMPLO = { grupo: 'Viaje a Lisboa', quien: 'Ana', concepto: 'Cena', importe: 6000, saldo: -2000 };
/** Vista previa de cómo llega el aviso en el formato elegido. */
function vistaAviso(f) {
  const e = EJEMPLO;
  const texto = f === 'saldo'
    ? `${e.concepto}: ${formato(e.importe)} · Tu saldo: ${conSigno(e.saldo)}`
    : `${e.quien} añadió «${e.concepto}» · ${formato(e.importe)}<br>Tu saldo: ${conSigno(e.saldo)}`;
  return `<div class="noti"><img src="iconos/icono-192.png" alt="" width="38" height="38">
    <div class="noti-c"><div class="noti-cab"><b>${e.grupo}</b><span>ahora</span></div><p>${texto}</p></div></div>`;
}

/** Avisos al móvil (SPEC 3.12): activar, apagar y formato. */
function avisos() {
  if (!Av.hay) {
    return esIOS && !instalada()
      ? '<div class="card aire"><p class="mut peq">En iPhone los avisos llegan con la app en la pantalla de inicio.</p><button class="btn fijo" data-a="guia">Instalar la app</button></div>'
      : '<div class="card aire"><p class="mut peq">Este navegador no permite avisos.</p></div>';
  }
  if (Av.permiso() === 'denied') {
    return '<div class="card aire"><p class="mut peq">Has bloqueado los avisos de TrikiTown. Puedes permitirlos en los ajustes del móvil, en Notificaciones.</p></div>';
  }
  const on = A.ajuste('avisos') === true && Av.permiso() === 'granted';
  const f = A.ajuste('formatoAvisos') ?? 'completa';
  return `<div class="card aire"><div class="t">Avisarme de gastos y pagos</div>${opciones('aj-avisos', [['si', 'Sí'], ['no', 'No']], on ? 'si' : 'no')}
    ${on ? `<div class="t">Qué dice el aviso</div>${opciones('aj-formato', Av.FORMATOS.map(([v, n]) => [v, n]), f)}<p class="mut">${Av.FORMATOS.find(([v]) => v === f)?.[2] ?? ''}</p>${vistaAviso(f)}` : '<p class="mut">Solo de los gastos en los que participas y de tus pagos.</p>'}</div>`;
}

/** @param {{ avatar: string|null, cat: string, abierto: boolean, nombre: string }} AV el perfil que se está editando */
export function pintaAjustes(AV) {
  const tema = A.ajuste('tema') ?? 'oscuro';
  const vibra = A.ajuste('vibra') === false ? 'no' : 'si';
  const uso = A.ajuste('uso') === false ? 'no' : 'si';
  return `<div class="scroll">
    <div class="fila"><button class="round" data-a="atras" aria-label="Volver">${icono(I.atras)}</button><h1 class="titulo">Ajustes</h1></div>
    <div class="col"><div class="sec">Tu perfil</div>
      <div class="yo"><button class="elige" data-a="av-abrir" aria-label="Elegir tu avatar" aria-expanded="${AV.abierto}">${avatar({ nombre: AV.nombre || '?', color: 1, avatar: AV.avatar }, 44)}</button>
        <input class="inp" id="aj-nombre" aria-label="Tu nombre" placeholder="Tu nombre" maxlength="30" autocomplete="off" value="${esc(AV.nombre)}"><button class="btn fijo" data-a="aj-nombre">Guardar</button></div>
      ${AV.abierto ? selectorAvatar(AV) : '<p class="mut">Es el nombre y el avatar que se proponen al crear un grupo o al entrar en uno.</p>'}</div>
    <div class="col"><div class="sec">Tu cuenta</div>${cuenta()}</div>
    <div class="col"><div class="sec">Apariencia</div>
      <div class="card aire"><div class="t">Tema</div>${opciones('aj-tema', TEMAS, tema)}
        ${tema === 'auto' ? '<p class="mut">Claro u oscuro según lo tenga el móvil.</p>' : ''}
        <div class="t">Vibración al tocar</div>${opciones('aj-vibra', [['si', 'Sí'], ['no', 'No']], vibra)}
        <p class="mut">La vibración depende del móvil: en algunos no se nota.</p></div></div>
    <div class="col"><div class="sec">Avisos</div>${avisos()}</div>
    ${instalada() || (esIOS && !Av.hay) ? '' : '<div class="col"><div class="sec">App</div><button class="btn fijo" data-a="guia">Instalar la app en el móvil</button></div>'}
    <div class="col"><div class="sec">Datos</div>
      <div class="card aire"><div class="t">Ayudar a mejorar la app (anónimo)</div>${opciones('aj-uso', [['si', 'Sí'], ['no', 'No']], uso)}
        <p class="mut">Cuenta qué pantallas y funciones se usan y cuánto se tarda en apuntar un gasto. Nunca quién, ni grupos, nombres o importes.</p></div>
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

/** Panel propio antes de la ventana del sistema: se ofrece una vez, al crear o unirse a un grupo. */
export function hojaAvisos() {
  return `<div class="grab"></div><div class="campana" aria-hidden="true">${icono(I.campana)}</div>
    <h1>¿Te avisamos?</h1>
    <p class="mut peq">Cuando alguien añada un gasto en el que participas o marque un pago tuyo, te llega un aviso al momento. Lo puedes cambiar cuando quieras en Ajustes.</p>
    <div class="botones"><button class="btn" data-a="avisos-no">Ahora no</button><button class="btn pri" data-a="avisos-si">Activar avisos</button></div>`;
}
