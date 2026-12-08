// Paneles de gasto: nuevo y editar (teclado propio), detalle y pedir revisión.
import * as A from '../../lib/almacen.js';
import { CATS, categoriaPorReglas } from '../../lib/categorias.js';
import { diaLargo } from '../../lib/fechas.js';
import { partes, partesDe, cuadre } from '../../domain/saldos.js';
import { formato, aCentimos, conMiles } from '../../domain/dinero.js';
import { esc, avatar, icono, I } from '../../ui/html.js';

/**
 * @typedef {{ id: string|null, importe: string, concepto: string, pagador: string, participantes: string[], categoria: string, mas: boolean, aMano: boolean, fijos: Record<string, string> }} Formulario
 * `importe` es el texto del teclado ("12,5"); se pasa a céntimos al guardar.
 * `aMano`: se ven las casillas de importes a mano (SPEC 3.3); `fijos`: lo escrito en ellas, por persona ("25" o "12,50").
 */

/** Lo escrito a mano, en céntimos. Solo cuenta lo que es una cifra válida de alguien del reparto. */
export function fijosDe(F) {
  /** @type {Record<string, number>} */
  const f = {};
  if (!F.aMano || F.participantes.length < 2) return f;
  for (const id of F.participantes) {
    const t = (F.fijos[id] ?? '').trim().replace('.', ',');
    if (/^\d{1,7}(,\d{0,2})?$/.test(t)) f[id] = aCentimos(t);
  }
  return f;
}

/** ¿Hay algún importe escrito a mano? */
const aMedida = (F) => Object.keys(fijosDe(F)).length > 0;

/** Cómo queda el reparto con lo escrito a mano: lo que queda, entre cuántos y si hay error. */
export const cuadreDe = (F) => cuadre(aCentimos(F.importe), F.participantes, fijosDe(F));

/**
 * La línea bajo las casillas: "Quedan 75,00 € entre 3 · 25,00 € cada uno", o el error en rojo.
 * @returns {{ texto: string, mal: boolean }}
 */
export function textoCuadre(g, F) {
  const c = cuadreDe(F);
  if (c.error === 'pasa') return { texto: `Te pasas ${formato(c.diferencia)} del total`, mal: true };
  if (c.error === 'cuadra') return { texto: `Faltan ${formato(c.diferencia)} por repartir`, mal: true };
  if (!Object.keys(c.fijos).length) return { texto: 'Escribe solo lo de quien no paga a partes iguales. El resto se reparte entre los demás.', mal: false };
  if (!c.libres.length) return { texto: 'Cuadra con el total', mal: false };
  if (c.libres.length === 1) return { texto: `Quedan ${formato(c.resto)} para ${A.quien(g, c.libres[0])}`, mal: false };
  const exacto = c.resto % c.libres.length === 0; // si no, unos llevan un céntimo más: se redondea y se dice "≈"
  return { texto: `Quedan ${formato(c.resto)} entre ${c.libres.length} · ${exacto ? '' : '≈ '}${formato(Math.round(c.resto / c.libres.length))} cada uno`, mal: false };
}

/** Lo que toca ahora a cada persona, para el gris de las casillas ("auto · 12,50 €"). */
export function autoDe(g, F) {
  const importe = aCentimos(F.importe);
  const c = cuadreDe(F);
  const p = partes(importe, F.participantes, g.miembros.map((m) => m.id), c.error ? null : c.fijos);
  return (id) => (c.error || !importe ? 'auto' : `auto · ${formato(p[id] ?? 0)}`);
}

/** Línea bajo el importe: cuánto toca a cada uno. */
export function repartoTexto(F) {
  const n = F.participantes.length;
  if (!n) return 'Elige al menos una persona';
  if (aMedida(F)) return 'Reparto a medida';
  // Si no sale exacto, unos llevan un céntimo más: se redondea y se dice "≈", como en el cuadre.
  const importe = aCentimos(F.importe);
  return `${importe % n ? '≈ ' : ''}${formato(Math.round(importe / n))} por persona`;
}

/** Resumen de los valores por defecto: "Pagas tú · entre todos · IA: Restaurantes". */
export function resumen(g, F) {
  const paga = F.pagador === g.yo ? 'Pagas tú' : `Paga ${A.miembro(g, F.pagador).nombre}`;
  const entre = aMedida(F) ? 'a medida' : F.participantes.length === g.miembros.length ? 'entre todos' : `entre ${F.participantes.length}`;
  const cat = F.categoria === 'ia' ? (F.concepto.trim() ? `IA: ${CATS[categoriaPorReglas(F.concepto)].n}` : 'Categoría IA') : CATS[F.categoria].n;
  return `${paga} · ${entre} · ${cat}`;
}

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'b'];

/** El importe como un campo: "0,00 €" en gris con cursor mientras está vacío; al teclear, el número lo sustituye. */
export function importeHtml(s) {
  return s ? `${esc(conMiles(s))}<span class="cursor" aria-hidden="true"></span> €` : `<span class="cursor" aria-hidden="true"></span><span class="vacio">0,00 €</span>`;
}

/** ¿Se reparte entre todos? Entonces el chip "Todos" va marcado y ninguna persona (SPEC 3.3). */
export const entreTodos = (g, F) => F.participantes.length === g.miembros.length;

/** Las casillas de importes a mano, una por persona del reparto, y la línea de lo que queda (SPEC 3.3). */
function importesAMano(g, F) {
  if (F.participantes.length < 2) return '';
  const boton = `<div class="wrap"><button class="chip t44 borde ${F.aMano ? 'on' : ''}" data-a="fmano" aria-pressed="${F.aMano}">${icono(I.editar)}Poner importes a mano</button></div>`;
  if (!F.aMano) return boton;
  const auto = autoDe(g, F);
  const c = textoCuadre(g, F);
  const filas = g.miembros.filter((m) => F.participantes.includes(m.id)).map((m) => `<label class="row">${avatar(m, 28)}<span class="g t">${esc(A.quien(g, m.id))}</span>
    <input class="inp" data-fijo="${m.id}" inputmode="decimal" autocomplete="off" maxlength="10" enterkeyhint="done" aria-label="Importe de ${esc(A.quien(g, m.id))} en euros" placeholder="${auto(m.id)}" value="${esc(F.fijos[m.id] ?? '')}"></label>`);
  return `${boton}<div class="card manos">${filas.join('')}</div>
    <p class="peq ${c.mal ? 'neg' : 'mut'}" id="f-cuadre" aria-live="polite">${esc(c.texto)}</p>`;
}

/** @param {Formulario} F */
export function hojaGasto(g, F) {
  const todos = entreTodos(g, F);
  const chip = (accion, v, on, texto, extra = '') => `<button class="chip ${extra} ${on ? 'on' : ''}" data-a="${accion}" data-v="${v}" aria-pressed="${on}">${texto}</button>`;
  const chips = (accion, activo) => g.miembros.map((m) => chip(accion, m.id, activo(m.id), esc(A.quien(g, m.id)))).join('');
  const opciones = `<div class="col"><div class="sec">Pagado por</div><div class="wrap">${chips('fpaga', (id) => F.pagador === id)}</div></div>
    <div class="col"><div class="sec">Se reparte entre</div><div class="wrap">${chip('fparte', 'todos', todos, 'Todos', 'acento')}${chips('fparte', (id) => !todos && F.participantes.includes(id))}</div>${importesAMano(g, F)}</div>
    <div class="col"><div class="sec">Categoría</div><div class="wrap">${chip('fcat', 'ia', F.categoria === 'ia', 'IA automática', 'acento')}
      ${Object.entries(CATS).map(([id, c]) => chip('fcat', id, F.categoria === id, c.n)).join('')}</div></div>`;
  const teclado = `<div class="pad">${TECLAS.map((t) => `<button data-a="tecla" data-v="${t}"${t === 'b' ? ' aria-label="Borrar"' : ''}>${t === 'b' ? icono(I.borrar) : t}</button>`).join('')}</div>`;
  return `<div class="grab"></div><h1>${F.id ? 'Editar gasto' : 'Nuevo gasto'}</h1>
    <button class="importe ${F.mas ? '' : 'activo'}" data-a="fimporte" aria-label="Importe"><span class="sec">Importe</span>
      <span class="big" id="f-importe" aria-live="polite">${importeHtml(F.importe)}</span><span class="mut" id="f-reparto">${repartoTexto(F)}</span></button>
    <input class="inp" id="f-concepto" aria-label="Concepto" placeholder="¿En qué? Por ejemplo, desayuno" maxlength="80" enterkeyhint="done" value="${esc(F.concepto)}">
    <button class="row resumen" data-a="mas" aria-expanded="${F.mas}"><span class="g" id="f-resumen">${esc(resumen(g, F))}</span><span class="acc t">${F.mas ? 'Listo' : 'Cambiar'}</span></button>
    ${F.mas ? opciones : teclado}
    <button class="btn pri alto" data-a="guardar">${F.id ? 'Guardar cambios' : 'Guardar gasto'}</button>`;
}

export function hojaDetalle(g, k, x) {
  const c = CATS[A.catDe(x)] ?? CATS.otros;
  const p = partesDe(x, k.orden);
  return `<div class="grab"></div>
    <div class="fila"><span class="ic" style="--c:var(${c.c})">${icono(c.d)}</span><div class="g"><h1>${esc(x.concepto)}</h1><div class="mut">${diaLargo(x.fecha)} · ${c.n}${x.categoria === 'ia' ? ' · asignada por IA' : ' · elegida a mano'}</div></div></div>
    <div class="big centro">${formato(x.importe)}</div>
    <div class="card"><div class="row entre"><span class="mut peq">Pagó</span><b>${esc(A.quien(g, x.pagador))}</b></div>
      ${x.fijos ? '<div class="row entre"><span class="mut peq">Reparto</span><span class="peq">a medida · el resto, a partes iguales</span></div>' : ''}
      ${Object.entries(p).map(([id, c2]) => `<div class="row">${avatar(A.miembro(g, id), 28)}<span class="g">${esc(A.quien(g, id))}${x.fijos && id in x.fijos ? ' <span class="mut peq">· a mano</span>' : ''}</span><b>${formato(c2)}</b></div>`).join('')}</div>
    ${x.revision ? `<p class="mut peq">En revisión${x.revision.mensaje ? `: «${esc(x.revision.mensaje)}»` : '.'} Se resuelve en Actividad.</p>` : ''}
    <div class="botones"><button class="btn pri peq" data-a="editar" data-v="${x.id}">Editar</button>
      ${x.revision ? '<div class="btn peq aviso">En revisión</div>' : `<button class="btn peq" data-a="revisar" data-v="${x.id}">Pedir revisión</button>`}
      <button class="btn peq aviso" data-a="eliminar" data-v="${x.id}">Eliminar</button></div>`;
}

/** El gasto en una fila, para los paneles que preguntan por él. */
const tarjetaGasto = (g, x) => {
  const c = CATS[A.catDe(x)] ?? CATS.otros;
  return `<div class="card"><div class="row"><span class="ic" style="--c:var(${c.c})">${icono(c.d)}</span>
    <span class="g"><span class="t">${esc(x.concepto)}</span><span class="mut">${x.pagador === g.yo ? 'Pagaste tú' : `Pagó ${esc(A.miembro(g, x.pagador).nombre)}`} · ${x.fijos ? 'a medida' : `entre ${x.participantes.length}`}</span></span>
    <b>${formato(x.importe)}</b></div></div>`;
};

/** Segunda comprobación antes de eliminar un gasto. */
export function hojaEliminar(g, x) {
  return `<div class="grab"></div><h1>¿Eliminar este gasto?</h1>
    ${tarjetaGasto(g, x)}
    <p class="mut peq">Los saldos se recalculan. Queda anotado en Actividad y se puede restaurar.</p>
    <div class="botones"><button class="btn" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="eliminar-si" data-v="${x.id}">Eliminar</button></div>`;
}

/**
 * Pedir revisión (SPEC 3.6): motivo y, si se quiere, un cambio concreto: otro importe, sacar a alguien o las dos cosas.
 * @param {{ id: string, mensaje: string, quitar: string|null, importe: string }} R `importe`: el texto escrito ("18,50")
 */
export function hojaRevision(g, x, R) {
  return `<div class="grab"></div><h1>Pedir revisión</h1>
    ${tarjetaGasto(g, x)}
    <input class="inp" id="r-mensaje" aria-label="Motivo de la revisión" placeholder="Escribe el motivo" maxlength="140" autocomplete="off" enterkeyhint="send" value="${esc(R.mensaje)}">
    <div class="col"><div class="sec">Proponer otro importe (opcional)</div>
      <input class="inp" id="r-importe" inputmode="decimal" autocomplete="off" aria-label="Importe nuevo en euros" placeholder="Importe nuevo (ahora ${formato(x.importe)})" maxlength="10" enterkeyhint="send" value="${esc(R.importe)}"></div>
    ${x.participantes.length > 1 ? `<div class="col"><div class="sec">Proponer sacar a alguien del reparto (opcional)</div><div class="wrap">
      ${x.participantes.map((id) => `<button class="chip ${R.quitar === id ? 'on' : ''}" data-a="rquitar" data-v="${id}" aria-pressed="${R.quitar === id}">${esc(A.quien(g, id))}</button>`).join('')}</div></div>` : ''}
    <p class="mut">El motivo, el cambio y tu nombre se verán en Actividad. Lo acepta cualquier otra persona del grupo.</p>
    <button class="btn pri alto" data-a="enviar-revision">Pedir revisión</button>`;
}
