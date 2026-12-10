// Paneles de gasto: nuevo y editar, detalle y eliminar.
import * as A from '../../lib/almacen.js?v=0.7.23';
import { CATS, catInfo, categoriaPorReglas } from '../../lib/categorias.js?v=0.7.23';
import { MAX_PROPIAS, LARGO_PROPIA, propiasParaElegir } from '../../domain/propias.js?v=0.7.23';
import { diaLargo } from '../../lib/fechas.js?v=0.7.23';
import { partes, partesDe, cuadre } from '../../domain/saldos.js?v=0.7.23';
import { formato, aCentimos, conMiles } from '../../domain/dinero.js?v=0.7.23';
import { esc, avatar, icono, I } from '../../ui/html.js?v=0.7.23';

/**
 * @typedef {{ id: string|null, importe: string, concepto: string, pagador: string, participantes: string[], categoria: string, cat: boolean, aMano: boolean, fijos: Record<string, string>, ticket?: string|null, ticketUrl?: string|null, subiendo?: boolean, nueva?: { id: string, n: string, c: number }|null, escribe?: boolean }} Formulario
 * `importe` es el texto escrito ("12,5"); se pasa a céntimos al guardar.
 * `cat`: las categorías están desplegadas bajo el concepto (SPEC 3.3).
 * `nueva`: la categoría propia escrita en este panel, que se añade al grupo al guardar. `escribe`: el campo para escribirla está abierto.
 * `aMano`: se ven las casillas de importes a mano (SPEC 3.3); `fijos`: lo escrito en ellas, por persona ("25" o "12,50").
 * `ticket`: la foto del ticket (ruta o foto local); `ticketUrl`: cómo se enseña; `subiendo`: aún se está preparando o subiendo.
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

/** Lo que toca a cada persona en la lista del reparto: "9,10 €", "—" sin importe o con el cuadre mal, o "no participa". */
export function partesTexto(g, F) {
  const importe = aCentimos(F.importe);
  const c = cuadreDe(F);
  const p = importe && F.participantes.length && !c.error ? partes(importe, F.participantes, g.miembros.map((m) => m.id), c.fijos) : {};
  return (id) => (!F.participantes.includes(id) ? 'no participa' : id in p ? formato(p[id]) : '—');
}

/** Las categorías propias del grupo para elegir, con la recién escrita en este panel. */
export const propiasDe = (g, F) => propiasParaElegir([...(g.categorias ?? []), ...(F.nueva ? [F.nueva] : [])]);

/** La categoría que se ve en la píldora: la elegida o, en automática, la que sale del concepto. */
export function categoriaVista(g, F) {
  if (F.categoria !== 'ia') return { c: catInfo(g, F.categoria, F.nueva), ia: false };
  return { c: F.concepto.trim() ? CATS[categoriaPorReglas(F.concepto)] : null, ia: true };
}

/** La píldora de categoría bajo el concepto (SPEC 3.3): dice cuál será y si es automática. Al tocarla, despliega las opciones. */
export function botonCategoria(g, F) {
  const { c, ia } = categoriaVista(g, F);
  const texto = ia ? `<b>Categoría automática</b>${c ? ` · ${esc(c.n)}` : ''}` : `Categoría: <b>${esc(c.n)}</b>`;
  const etiqueta = ia ? `Categoría automática${c ? `: ${c.n}` : ''}` : `Categoría: ${c.n}`;
  return `<button class="cat-pildora${F.cat ? ' on' : ''}${ia ? ' auto' : ''}" id="f-cat" data-a="fcatabre" aria-expanded="${F.cat}" aria-label="${esc(etiqueta)}" style="--c:var(${ia ? '--acc' : c.c})">
    <span class="cat-ic">${icono(ia ? I.chispa : c.d)}</span><span class="g">${texto}</span><span class="flecha">${icono(I.abajo)}</span></button>`;
}

/** Las opciones desplegadas: automática, las de siempre, las propias y "Escribir otra…" (o su campo). */
function opcionesCategoria(g, F, chip) {
  const propias = propiasDe(g, F);
  const lleno = propias.length >= MAX_PROPIAS;
  const fijas = Object.entries(CATS).map(([id, c]) => chip('fcat', id, F.categoria === id, esc(c.n))).join('');
  const suyas = propias.map((p) => chip('fcat', p.id, F.categoria === p.id, `${icono(I.etiqueta)}${esc(p.n)}`, 'propia')).join('');
  const escribir = F.escribe
    ? `<div class="cat-nueva"><input class="inp" id="f-cat-nueva" aria-label="Categoría nueva" placeholder="Por ejemplo, gasolina" maxlength="${LARGO_PROPIA}" enterkeyhint="done" autocomplete="off"><button class="btn pri" data-a="fcat-anade">Añadir</button></div>`
    : `<button class="chip borde" data-a="fcat-escribe"${lleno ? ' disabled' : ''}>${icono(I.editar)}Escribir otra…</button>`;
  return `<div class="wrap cat-opciones">${chip('fcat', 'ia', F.categoria === 'ia', `${icono(I.chispa)}Automática`, 'acento')}${fijas}${suyas}${F.escribe ? '' : escribir}</div>
    ${F.escribe ? escribir : ''}${lleno && !F.escribe ? `<p class="mut peq">El grupo ya tiene ${MAX_PROPIAS} categorías propias: elige una de ellas.</p>` : ''}`;
}

/**
 * El botón de la foto del ticket, a la derecha del de categoría (SPEC 3.3). Sin foto, una cámara que abre
 * el selector del móvil (cámara o fototeca); con ella, la miniatura, que se abre en grande, y una X para quitarla.
 */
export function botonFoto(F) {
  if (F.ticket || F.subiendo) {
    const img = F.ticketUrl ? `<img src="${esc(F.ticketUrl)}" alt="">` : '';
    return `<div class="foto-btn con${F.subiendo ? ' subiendo' : ''}" id="f-ticket">
      <button class="foto-ver" data-a="fticket-ver" aria-label="${F.subiendo ? 'Subiendo la foto del ticket' : 'Ver la foto del ticket'}">${img}</button>
      ${F.subiendo ? '' : `<button class="foto-x" data-a="fticket-quita" aria-label="Quitar la foto del ticket">${icono(I.quitar)}</button>`}</div>`;
  }
  return `<label class="cat-btn foto-btn" id="f-ticket" style="--c:var(--mut)" aria-label="Añadir la foto del ticket">${icono(I.camara)}
    <input type="file" accept="image/*" id="f-ticket-in" class="oculto"></label>`;
}

/** Título del reparto: "entre todos" o "entre 5 de 6". */
export const tituloReparto = (g, F) => `Se reparte entre ${entreTodos(g, F) ? 'todos' : `${F.participantes.length} de ${g.miembros.length}`}`;

/** El importe como un campo: "0,00 €" en gris mientras está vacío; al teclear, el número lo sustituye. El cursor solo se ve escribiendo. */
export function importeHtml(s) {
  return s ? `${esc(conMiles(s))}<span class="cursor" aria-hidden="true"></span> €` : `<span class="cursor" aria-hidden="true"></span><span class="vacio">0,00 €</span>`;
}

/** ¿Se reparte entre todos? Entonces el chip "Todos" va marcado y ninguna persona (SPEC 3.3). */
export const entreTodos = (g, F) => F.participantes.length === g.miembros.length;

/** El botón de importes a mano y, con ellos abiertos, la línea de lo que queda (SPEC 3.3). */
function botonAMano(g, F) {
  if (F.participantes.length < 2) return '';
  const boton = `<button class="enlace" data-a="fmano" aria-pressed="${F.aMano}">${icono(F.aMano ? I.quitar : I.editar)}${F.aMano ? 'Quitar importes a mano' : 'Poner importes a mano'}</button>`;
  if (!F.aMano) return boton;
  const c = textoCuadre(g, F);
  return `<p class="peq ${c.mal ? 'neg' : 'mut'}" id="f-cuadre" aria-live="polite">${esc(c.texto)}</p>${boton}`;
}

/** Una persona de la lista del reparto: casilla y lo que le toca; con importes a mano, su casilla para escribirlo. */
function filaReparto(g, F, m, parte, auto) {
  const dentro = F.participantes.includes(m.id);
  const nombre = esc(A.quien(g, m.id));
  const marca = `<span class="chk${dentro ? ' on' : ''}" aria-hidden="true">${dentro ? icono(I.hecho) : ''}</span>`;
  if (F.aMano && dentro && F.participantes.length > 1) {
    return `<div class="row">${avatar(m, 28)}<span class="g t">${nombre}</span>
      <input class="inp" data-fijo="${m.id}" inputmode="decimal" autocomplete="off" maxlength="10" enterkeyhint="done" aria-label="Importe de ${nombre} en euros" placeholder="${auto(m.id)}" value="${esc(F.fijos[m.id] ?? '')}">
      <button class="chk-btn" data-a="fparte" data-v="${m.id}" aria-pressed="true" aria-label="${nombre} participa">${marca}</button></div>`;
  }
  return `<button class="row" data-a="fparte" data-v="${m.id}" aria-pressed="${dentro}">${avatar(m, 28)}<span class="g t">${nombre}</span>
    <span class="imp${dentro ? '' : ' fuera'}" data-parte="${m.id}">${parte(m.id)}</span>${marca}</button>`;
}

/** @param {Formulario} F */
export function hojaGasto(g, F) {
  const todos = entreTodos(g, F);
  const chip = (accion, v, on, texto, extra = '') => `<button class="chip ${extra} ${on ? 'on' : ''}" data-a="${accion}" data-v="${v}" aria-pressed="${on}">${texto}</button>`;
  const pagan = g.miembros.map((m) => chip('fpaga', m.id, F.pagador === m.id, `${avatar(m, 28)}${esc(A.quien(g, m.id))}`, 't44 con-av')).join('');
  const parte = partesTexto(g, F);
  const auto = autoDe(g, F);
  const reparto = g.miembros.map((m) => filaReparto(g, F, m, parte, auto)).join('');
  const categorias = F.cat ? opcionesCategoria(g, F, chip) : '';
  // El importe se escribe en un campo invisible encima de la tarjeta: así sale el teclado numérico del móvil y se ve con el punto de los miles.
  return `<div class="grab"></div><h1>${F.id ? 'Editar gasto' : 'Nuevo gasto'}</h1>
    <label class="importe"><span class="sec">Importe</span>
      <span class="big" id="f-importe" aria-hidden="true">${importeHtml(F.importe)}</span><span class="mut" id="f-reparto">${repartoTexto(F)}</span>
      <input id="f-importe-in" inputmode="decimal" autocomplete="off" enterkeyhint="next" aria-label="Importe en euros" value="${esc(F.importe)}"></label>
    <div class="col"><div class="concepto"><input class="inp" id="f-concepto" aria-label="Concepto" placeholder="¿En qué? Ej.: cena" maxlength="80" enterkeyhint="done" value="${esc(F.concepto)}">${botonFoto(F)}</div>${botonCategoria(g, F)}${categorias}</div>
    <div class="col"><div class="sec">Pagado por</div><div class="carril">${pagan}</div></div>
    <div class="col"><div class="cab-reparto"><div class="sec">${tituloReparto(g, F)}</div>${chip('fparte', 'todos', todos, 'Todos', 'acento')}</div>
      <div class="card reparto${F.aMano ? ' a-mano' : ''}">${reparto}</div>${botonAMano(g, F)}</div>
    ${F.id && g.miembros.length > 1 ? '<p class="mut peq centro">Al guardar, el gasto queda en revisión hasta que otra persona lo apruebe en Actividad.</p>' : ''}
    <button class="btn pri alto" data-a="guardar">${F.id ? 'Guardar cambios' : 'Guardar gasto'}</button>`;
}

/** La línea de un gasto en revisión: quién lo editó (SPEC 3.6) o, en las peticiones antiguas, el motivo. */
function enRevision(g, x) {
  const r = x.revision;
  if (r.tipo === 'edicion') return `En revisión: ${r.autor === g.yo ? 'lo editaste' : `lo editó ${esc(A.miembro(g, r.autor).nombre)}`}.`;
  return `En revisión${r.mensaje ? `: «${esc(r.mensaje)}»` : '.'}`;
}

export function hojaDetalle(g, k, x) {
  const c = catInfo(g, A.catDe(x));
  const p = partesDe(x, k.orden);
  return `<div class="grab"></div>
    <div class="fila"><span class="ic" style="--c:var(${c.c})">${icono(c.d)}</span><div class="g"><h1>${esc(x.concepto)}</h1><div class="mut">${diaLargo(x.fecha)} · ${esc(c.n)}${x.categoria === 'ia' ? ' · automática' : ' · elegida a mano'}</div></div></div>
    <div class="big centro">${formato(x.importe)}</div>
    ${x.ticket ? `<button class="ticket-mini" data-a="ver-ticket" data-v="${x.id}" aria-label="Ver la foto del ticket"><span class="mut peq">Cargando la foto…</span></button>` : ''}
    <div class="card"><div class="row entre"><span class="mut peq">Pagó</span><b>${esc(A.quien(g, x.pagador))}</b></div>
      ${x.fijos ? '<div class="row entre"><span class="mut peq">Reparto</span><span class="peq">a medida · el resto, a partes iguales</span></div>' : ''}
      ${Object.entries(p).map(([id, c2]) => `<div class="row">${avatar(A.miembro(g, id), 28)}<span class="g">${esc(A.quien(g, id))}${x.fijos && id in x.fijos ? ' <span class="mut peq">· a mano</span>' : ''}</span><b>${formato(c2)}</b></div>`).join('')}</div>
    ${x.revision ? `<p class="mut peq">${enRevision(g, x)} Se revisa en Actividad.</p>` : ''}
    <div class="botones"><button class="btn pri peq" data-a="editar" data-v="${x.id}">Editar</button>
      <button class="btn peq aviso" data-a="eliminar" data-v="${x.id}">Eliminar</button></div>`;
}

/** El gasto en una fila, para los paneles que preguntan por él. */
const tarjetaGasto = (g, x) => {
  const c = catInfo(g, A.catDe(x));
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
