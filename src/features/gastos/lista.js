// Pestaña Gastos: aviso de revisiones, buscador, filtro por persona y lista por día.
import * as A from '../../lib/almacen.js';
import { CATS } from '../../lib/categorias.js';
import { diaLargo } from '../../lib/fechas.js';
import { partesDe } from '../../domain/saldos.js';
import { formato } from '../../domain/dinero.js';
import { esc, avatar, icono, cuantos } from '../../ui/html.js';

/** "entre 4", o "a medida" si tiene importes a mano (SPEC 3.4). */
export const entreDe = (x) => (x.fijos ? 'a medida' : `entre ${x.participantes.length}`);

/** Fila deslizable de un gasto. `derecha`: texto pequeño bajo el importe. */
export function filaGasto(g, x, derecha) {
  const c = CATS[A.catDe(x)] ?? CATS.otros;
  const pago = x.pagador === g.yo ? 'Pagaste tú' : `Pagó ${esc(A.miembro(g, x.pagador).nombre)}`;
  const marca = x.revision ? ' · <span class="neg">en revisión</span>' : x.editado ? ' · editado' : '';
  return `<div class="sw"><span class="hint hl">Revisar</span><span class="hint hr">Eliminar</span>
    <button class="row" data-a="detalle" data-v="${x.id}"><span class="ic" style="--c:var(${c.c})">${icono(c.d)}</span>
      <span class="g"><span class="t">${esc(x.concepto)}</span><span class="mut">${pago} · ${entreDe(x)}${marca}</span></span>
      <span class="r"><span class="t">${formato(x.importe)}</span><span class="mut">${derecha}</span></span></button></div>`;
}

/** La lista sola, para refrescarla mientras se escribe en el buscador. */
export function listaGastos(g, k, V) {
  const q = V.q.trim().toLowerCase();
  let lista = V.filtro ? k.vivos.filter((x) => x.pagador === V.filtro || x.participantes.includes(V.filtro)) : k.vivos;
  if (q) lista = lista.filter((x) => `${x.concepto} ${(CATS[A.catDe(x)] ?? CATS.otros).n} ${A.quien(g, x.pagador)} ${A.miembro(g, x.pagador).nombre}`.toLowerCase().includes(q));
  if (!lista.length) return `<p class="mut peq">${q || V.filtro ? 'Ningún gasto coincide.' : 'Sin gastos todavía. Toca + para añadir el primero.'}</p>`;
  const dias = [...new Set(lista.map((x) => x.fecha))].sort().reverse();
  return dias
    .map((d) => {
      const delDia = lista.filter((x) => x.fecha === d).sort((a, b) => (a.creado < b.creado ? 1 : -1));
      const filas = delDia.map((x) => {
        const mia = g.yo && x.participantes.includes(g.yo) ? `tu parte ${formato(partesDe(x, k.orden)[g.yo])}` : 'no participas';
        return filaGasto(g, x, mia);
      });
      return `<div><div class="mut fila entre dia"><span>${diaLargo(d)}</span><span>${formato(delDia.reduce((a, x) => a + x.importe, 0))}</span></div><div class="card">${filas.join('')}</div></div>`;
    })
    .join('');
}

export function tabGastos(g, k, V) {
  const enRevision = k.vivos.filter((x) => x.revision).length;
  const ofrecerAcceso = A.ajuste('primerGasto') && !A.ajuste('accesoVisto');
  return `${enRevision ? `<button class="row banner" data-a="pestana" data-v="actividad"><span class="g">${cuantos(enRevision, 'gasto en revisión', 'gastos en revisión')}</span><span class="neg">Ver</span></button>` : ''}
    ${ofrecerAcceso ? `<div class="card aire"><div><div class="t">Guarda tu acceso</div><p class="mut peq">Entra con correo o Google para tener este grupo en cualquier dispositivo.</p></div><div class="botones"><button class="btn pri" data-a="acceso">Guardar acceso</button><button class="btn" data-a="no-acceso">Ahora no</button></div></div>` : ''}
    <input class="inp" id="q" type="search" enterkeyhint="search" placeholder="Buscar gasto, categoría o persona" aria-label="Buscar gastos" value="${esc(V.q)}">
    <div class="carril"><button class="chip ${V.filtro ? '' : 'on'}" data-a="filtro" data-v="">Todos</button>
      ${g.miembros.map((m) => `<button class="pers ${V.filtro === m.id ? 'on' : ''}" data-a="filtro" data-v="${m.id}" aria-label="Filtrar por ${esc(A.quien(g, m.id))}" aria-pressed="${V.filtro === m.id}">${avatar(m, 44)}<span>${esc(A.quien(g, m.id))}</span></button>`).join('')}</div>
    ${V.filtro ? `<button class="btn fijo" data-a="persona" data-v="${V.filtro}">${V.filtro === g.yo ? 'Ver mi ficha' : `Ver ficha de ${esc(A.miembro(g, V.filtro).nombre)}`}</button>` : ''}
    <div id="lista" class="col" style="gap:var(--gap)">${listaGastos(g, k, V)}</div>
    ${k.vivos.length && !A.ajuste('gestoVisto') ? '<p class="mut centro">Desliza un gasto: a la izquierda para eliminarlo, a la derecha para pedir revisión.</p>' : ''}`;
}
