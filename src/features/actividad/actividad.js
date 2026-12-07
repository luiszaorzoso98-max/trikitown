// Pestaña Actividad: revisiones pendientes e historial de cambios (solo crece).
import * as A from '../../lib/almacen.js';
import { momento } from '../../lib/fechas.js';
import { formato } from '../../domain/dinero.js';
import { esc, avatar, cuantos } from '../../ui/html.js';

/** Lo que hizo cada entrada del historial, en una frase. Si la hice yo, en segunda persona. */
function textoDe(h, yo) {
  const c = `<b>${esc(h.concepto ?? '')}</b>`;
  const v = (el, tu) => (yo ? tu : el);
  switch (h.tipo) {
    case 'alta': return `${v('apuntó', 'apuntaste')} ${c} · ${formato(h.despues)}`;
    case 'edicion': return `${v('editó', 'editaste')} ${c}${h.antes !== h.despues ? `: ${formato(h.antes)} → ${formato(h.despues)}` : ''}`;
    case 'borrado': return `${v('eliminó', 'eliminaste')} ${c} · ${formato(h.despues)}`;
    case 'restauracion': return `${v('restauró', 'restauraste')} ${c} · ${formato(h.despues)}`;
    case 'revision': return `${v('pidió', 'pediste')} revisar ${c}${h.nota ? `: «${esc(h.nota)}»` : ''}`;
    case 'revision-cerrada': return `${v('cerró', 'cerraste')} la revisión de ${c}`;
    case 'cambio-aceptado': return `${v('aceptó', 'aceptaste')} el cambio en ${c}: ahora entre ${h.despues}`;
    case 'miembro': return `${v('se unió', 'te uniste')} al grupo con el enlace`;
    case 'grupo': return `${v('creó', 'creaste')} el grupo${h.despues ? ` y ${v('añadió', 'añadiste')} a ${cuantos(h.despues, 'persona', 'personas')}` : ''}`;
    default: return '';
  }
}

export function tabActividad(g, k) {
  const pendientes = k.vivos.filter((x) => x.revision);
  const historial = g.historial.map((h, i) => [h, i]).sort((a, b) => Date.parse(b[0].hora) - Date.parse(a[0].hora) || b[1] - a[1]).map(([h]) => h);
  // Un gasto eliminado se restaura desde su última entrada de borrado.
  const restaurable = new Set();
  const vistos = new Set();
  for (const h of historial) {
    if (h.tipo !== 'borrado' || vistos.has(h.gasto)) continue;
    vistos.add(h.gasto);
    if (g.gastos.find((x) => x.id === h.gasto)?.eliminado) restaurable.add(h.id);
  }
  return `<div class="sec">Revisiones · ${pendientes.length ? cuantos(pendientes.length, 'pendiente', 'pendientes') : 'ninguna pendiente'}</div>
    ${pendientes.map((x) => {
      const r = x.revision;
      const pide = `${r.autor === g.yo ? 'Pides' : `${esc(A.miembro(g, r.autor).nombre)} pide`} revisarlo${r.mensaje ? `: «${esc(r.mensaje)}»` : '.'}`;
      const quedan = x.participantes.length - 1;
      const propuesta = r.quitar && quedan > 0
        ? `<p class="mut">Si se acepta, ${esc(A.quien(g, r.quitar))} ${r.quitar === g.yo ? 'sales' : 'sale'} del reparto: ${formato(Math.floor(x.importe / quedan))} por persona entre ${quedan}.</p>
           <div class="botones"><button class="btn pri" data-a="aceptar" data-v="${x.id}">Aceptar cambio</button><button class="btn" data-a="dejar" data-v="${x.id}">Dejar como está</button></div>`
        : `<div class="botones"><button class="btn pri" data-a="dejar" data-v="${x.id}">Marcar como revisado</button></div>`;
      return `<div class="card aire revision"><div class="fila entre t"><span class="g">${esc(x.concepto)}</span><span>${formato(x.importe)}</span></div><p class="peq">${pide}</p>${propuesta}</div>`;
    }).join('')}
    <div class="sec">Historial de cambios</div>
    <div class="card">${historial.map((h) => {
      // En un alta, quien apunta puede no ser quien paga: se dice quién pagó y se enseña a la derecha.
      const pagador = h.tipo === 'alta' ? g.gastos.find((x) => x.id === h.gasto)?.pagador : null;
      return `<div class="row arriba">${avatar(A.miembro(g, h.autor), 32)}
      <span class="g peq">${esc(A.quien(g, h.autor))} ${textoDe(h, h.autor === g.yo)}<br><span class="mut">${pagador ? `${pagador === g.yo ? 'Pagaste tú' : `Pagó ${esc(A.miembro(g, pagador).nombre)}`} · ` : ''}${momento(h.hora)}</span></span>
      ${pagador ? `<span class="paga">${avatar(A.miembro(g, pagador), 28)}pagó</span>` : ''}
      ${restaurable.has(h.id) ? `<button class="chip t44" data-a="restaurar" data-v="${h.gasto}">Restaurar</button>` : ''}</div>`;
    }).join('') || '<div class="row mut">Aquí aparecerá todo lo que pase en el grupo.</div>'}</div>`;
}
