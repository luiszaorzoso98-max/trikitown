// Invitar: enlace del grupo, mensaje para WhatsApp y la pantalla "¿Quién eres?".
import * as A from '../../lib/almacen.js?v=0.7.18';
import { esc, avatar, icono, I, cuantos } from '../../ui/html.js?v=0.7.18';
import { selectorAvatar } from '../../lib/avatares.js?v=0.7.18';

/** Enlace del grupo. En GitHub Pages no existen rutas /g/<código>, así que el código va como parámetro. */
export const enlaceDe = (g) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?g=${g.codigo}`;

export const mensajeDe = (g) => `Únete a «${g.nombre}» en TrikiTown y apunta tus gastos: ${enlaceDe(g)}`;

/** Saca el código de un enlace pegado (o del propio código). */
export function codigoDe(texto) {
  const t = String(texto ?? '').trim();
  return /[?&]g=([^&#\s]+)/.exec(t)?.[1] ?? /\/g\/([^/?#\s]+)/.exec(t)?.[1] ?? (/^[\w-]{6,}$/.test(t) ? t : null);
}

export function hojaInvitar(g) {
  return `<div class="grab"></div><h1>Invitar a ${esc(g.nombre)}</h1>
    <p class="mut peq">Quien abra el enlace entra como invitado: elige su nombre y ya puede apuntar gastos. Sin registro.</p>
    <div class="card mensaje">Únete a «${esc(g.nombre)}» en TrikiTown y apunta tus gastos:<br><span class="acc">${esc(enlaceDe(g))}</span></div>
    <div class="botones"><button class="btn pri" data-a="wa">Enviar por WhatsApp</button><button class="btn fijo" data-a="copiar">Copiar enlace</button></div>
    ${g.yo === g.creador ? '<button class="enlace" data-a="regenerar">Cambiar el enlace por uno nuevo</button>' : ''}`;
}

/** Pantalla "¿Quién eres?" al abrir el enlace de un grupo. `g` es null si aún no se ha encontrado; `buscando`, si se está pidiendo al servidor. */
export function pintaQuien(g, AV, buscando = false) {
  if (!g) {
    return `<div class="scroll">
      <div class="fila"><button class="round" data-a="atras" aria-label="Volver a inicio">${icono(I.atras)}</button><div class="wm" aria-label="TrikiTown">Triki<span>Town</span></div></div>
      ${buscando
        ? '<h1 class="titulo">Buscando el grupo…</h1><p class="mut peq">Un momento.</p>'
        : `<h1 class="titulo">No encuentro ese grupo</h1>
      <p class="mut peq">Puede que el enlace esté incompleto, que quien creó el grupo lo haya cambiado por uno nuevo o que no haya conexión. Pide que te lo envíen otra vez.</p>
      <button class="btn pri alto" data-a="atras">Ir a mis grupos</button>`}</div>`;
  }
  return `<div class="scroll">
    <div class="wm" aria-label="TrikiTown">Triki<span>Town</span></div>
    <div><h1 class="titulo">¿Quién eres?</h1><p class="mut peq">Te han invitado a «${esc(g.nombre)}» · ${cuantos(g.miembros.length, 'persona', 'personas')}</p></div>
    <div class="card">${g.miembros.map((m) => `<button class="row" data-a="soy" data-v="${m.id}">${avatar(m)}<span class="g t">${esc(m.nombre)}</span><span class="acc t">Soy yo</span></button>`).join('')}</div>
    <div class="col"><div class="sec">¿No estás en la lista?</div>
      <div class="yo"><button class="elige" data-a="av-abrir" aria-label="Elegir tu avatar" aria-expanded="${AV.abierto}">${avatar({ nombre: AV.nombre || '?', color: (g.miembros.length % 7) + 1, avatar: AV.avatar }, 44)}</button>
        <input class="inp" id="q-nombre" aria-label="Tu nombre" placeholder="Tu nombre" maxlength="30" autocomplete="off" value="${esc(AV.nombre)}"><button class="btn fijo" data-a="soy-nuevo">Añadirme</button></div>
      ${AV.abierto ? selectorAvatar(AV) : '<p class="mut">Toca el círculo para elegir tu avatar.</p>'}</div>
    <button class="enlace" data-a="atras">Ahora no</button></div>`;
}
