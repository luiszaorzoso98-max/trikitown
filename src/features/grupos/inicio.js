// Inicio: lista de grupos, burbuja con el saldo total y sus paneles (deudas, nuevo grupo, unirme).
import * as A from '../../lib/almacen.js?v=0.7.21';
import { formato, conSigno } from '../../domain/dinero.js?v=0.7.21';
import { esc, avatar, cls, cuantos, icono, I } from '../../ui/html.js?v=0.7.21';
import { selectorAvatar } from '../../lib/avatares.js?v=0.7.21';

/** Atajo de tema (SPEC 3.15): el icono enseña el tema al que se va. */
export function botonTema() {
  const claro = document.documentElement.dataset.tema === 'claro';
  return `<button class="round tema-btn" data-a="tema" aria-label="Cambiar a modo ${claro ? 'oscuro' : 'claro'}">${icono(claro ? I.luna : I.sol)}</button>`;
}

/** Mi saldo en cada grupo en el que ya he entrado y que no he archivado. */
const mios = () => A.grupos().filter((g) => g.yo && !A.archivado(g)).map((g) => ({ g, k: A.cuentas(g) }));

/** Etiqueta pequeña junto al nombre del grupo: "Ejemplo" o "Saldado". */
export const etiquetas = (g) => `${A.esEjemplo(g) ? '<span class="etiqueta">Ejemplo</span>' : ''}${A.archivado(g) ? '<span class="etiqueta saldado">Saldado</span>' : ''}`;

function tarjeta(g, i) {
  const k = A.cuentas(g);
  const s = g.yo ? k.saldo[g.yo] ?? 0 : 0;
  const archivado = A.archivado(g);
  // El ejemplo se quita desde aquí con la X de la esquina (SPEC 3.1); un botón no puede ir dentro de otro, por eso la caja.
  const quita = A.esEjemplo(g) ? `<button class="quita-ej" data-a="quitar-ejemplo-inicio" data-v="${g.id}" aria-label="Quitar el grupo de ejemplo"><span>${icono(I.quitar)}</span></button>` : '';
  // Deslizar a la izquierda archiva o desarchiva (SPEC 3.1); el texto de debajo se ve al apartar la tarjeta.
  return `<div class="tarjeta desliza"><span class="hint hr" aria-hidden="true">${archivado ? 'Desarchivar' : 'Archivar'}</span><button class="card row grupo${archivado ? ' archivado' : ''}" data-a="abrir" data-v="${g.id}">
      <span class="letra" style="--c:var(--av-${(i % 7) + 1})" aria-hidden="true">${esc((g.nombre[0] ?? '?').toUpperCase())}</span>
      <span class="g"><span class="t">${esc(g.nombre)}</span><span class="mut">${etiquetas(g)}${cuantos(g.miembros.length, 'persona', 'personas')} · ${cuantos(k.vivos.length, 'gasto', 'gastos')}</span></span>
      <span class="r"><span class="t ${archivado ? '' : cls(s)}">${conSigno(s)}</span><span class="mut">${archivado ? 'archivado' : g.yo ? (s ? 'tu saldo' : 'en paz') : 'sin entrar'}</span></span>
    </button>${quita}</div>`;
}

export function pintaInicio() {
  const gs = A.grupos();
  const neto = mios().reduce((a, { g, k }) => a + (k.saldo[g.yo] ?? 0), 0);
  // El color de cada tarjeta sale de su posición en la lista completa, para que no cambie al archivar.
  const tarjetas = gs.map((g, i) => [g, i]).filter(([g]) => !A.archivado(g)).map(([g, i]) => tarjeta(g, i));
  const archivados = gs.map((g, i) => [g, i]).filter(([g]) => A.archivado(g)).map(([g, i]) => tarjeta(g, i));
  return `<div class="scroll junto">
    <div class="fila entre"><div class="wm" aria-label="TrikiTown">Triki<span>Town</span></div><div class="fila">${botonTema()}<button class="round" data-a="ajustes" aria-label="Ajustes">${icono(I.ajustes)}</button></div></div>
    <div class="fila entre">
      <h1 class="titulo">Tus Tri<span class="acc">kis</span></h1>
      <button class="bubble ${cls(neto)}" data-a="deudas" aria-label="Ver deudas pendientes">
        <span class="mut">${neto ? 'Tu saldo' : 'En paz'}</span><b class="${cls(neto)}" data-count="${Math.abs(neto)}" data-signo="${neto > 0 ? '+' : neto < 0 ? '−' : ''}">${conSigno(neto)}</b>
      </button>
    </div>
    ${tarjetas.join('') || `<p class="mut peq">${archivados.length ? 'Todos tus grupos están archivados.' : 'Sin grupos todavía. Crea el primero o únete con el enlace que te enviaron.'}</p>`}
    <div class="botones"><button class="btn pri" data-a="nuevo-grupo">Nuevo grupo</button><button class="btn" data-a="unirme">Unirme con enlace</button></div>
    ${gs.length ? '' : '<button class="btn fijo" data-a="demo">Ver un grupo de ejemplo</button>'}
    ${archivados.length ? `<div class="sec">Archivados</div>${archivados.join('')}` : ''}
  </div>`;
}

/** Panel de deudas pendientes: mis pagos sin marcar de todos los grupos. */
export function hojaDeudas() {
  let meDeben = 0;
  let debo = 0;
  const filas = [];
  for (const { g, k } of mios()) {
    for (const p of k.pagos) {
      if (p.hecho || (p.de !== g.yo && p.a !== g.yo)) continue;
      const pago = p.de === g.yo;
      if (pago) debo += p.importe;
      else meDeben += p.importe;
      const otro = A.miembro(g, pago ? p.a : p.de);
      filas.push(`<button class="row" data-a="ir-deuda" data-v="${g.id}">${avatar(otro)}
        <span class="g"><span class="t">${pago ? `Debes a ${esc(otro.nombre)}` : `${esc(otro.nombre)} te debe`}</span><span class="mut">${esc(g.nombre)}</span></span>
        <span class="t ${pago ? 'neg' : 'pos'}">${conSigno(pago ? -p.importe : p.importe)}</span></button>`);
    }
  }
  return `<div class="grab"></div><h1>Deudas pendientes</h1>
    <p class="mut peq">A tu favor <span class="pos">${conSigno(meDeben)}</span> · En contra <span class="neg">${conSigno(-debo)}</span></p>
    ${filas.length ? `<div class="card">${filas.join('')}</div><p class="mut centro">Toca una deuda para ir a liquidarla.</p>` : '<p class="mut peq">No tienes deudas pendientes.</p>'}`;
}

/**
 * @param {{ nombre: string, yo: string, otros: string[] }} N lo que lleva escrito
 * @param {{ avatar: string|null, cat: string, abierto: boolean }} AV el avatar de quien crea el grupo
 */
export function hojaNuevoGrupo(N, AV) {
  return `<div class="grab"></div><h1>Nuevo grupo</h1>
    <input class="inp" id="ng-nombre" aria-label="Nombre del grupo" placeholder="Nombre del grupo. Por ejemplo, Lisboa" maxlength="60" autocomplete="off" value="${esc(N.nombre)}">
    <div class="col"><div class="sec">Tú</div>
      <div class="yo"><button class="elige" data-a="av-abrir" aria-label="Elegir tu avatar" aria-expanded="${AV.abierto}">${avatar({ nombre: N.yo || '?', color: 1, avatar: AV.avatar }, 44)}</button>
        <input class="inp" id="ng-yo" aria-label="Tu nombre" placeholder="Tu nombre" maxlength="30" autocomplete="off" value="${esc(N.yo)}"></div>
      ${AV.abierto ? selectorAvatar(AV) : '<p class="mut">Toca el círculo para elegir tu avatar.</p>'}</div>
    <div class="col"><div class="sec">Quién más está</div>
      ${N.otros.length ? `<div class="wrap">${N.otros.map((n, i) => `<button class="chip" data-a="quitar-persona" data-v="${i}" aria-label="Quitar a ${esc(n)}">${esc(n)}${icono(I.quitar)}</button>`).join('')}</div>` : ''}
      <div class="botones"><input class="inp" id="ng-persona" aria-label="Nombre de otra persona" placeholder="Añadir persona" maxlength="30" autocomplete="off"><button class="btn fijo" data-a="anadir-persona">Añadir</button></div>
    </div>
    <p class="mut">También pueden añadirse ellos después, entrando con el enlace del grupo.</p>
    <button class="btn pri alto" data-a="crear-grupo">Crear grupo</button>`;
}

export function hojaUnirme() {
  return `<div class="grab"></div><h1>Unirme con enlace</h1>
    <p class="mut peq">Pega el enlace que te han enviado.</p>
    <input class="inp" id="un-enlace" aria-label="Enlace del grupo" placeholder="Enlace del grupo" autocapitalize="off" autocomplete="off" spellcheck="false">
    <button class="btn pri alto" data-a="entrar-enlace">Entrar</button>`;
}
