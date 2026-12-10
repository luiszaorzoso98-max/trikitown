// Pestaña Actividad: ediciones en revisión e historial de cambios (solo crece).
import * as A from '../../lib/almacen.js?v=0.7.22';
import { momento } from '../../lib/fechas.js?v=0.7.22';
import { formato } from '../../domain/dinero.js?v=0.7.22';
import { esc, avatar, cuantos } from '../../ui/html.js?v=0.7.22';
import { CATS } from '../../lib/categorias.js?v=0.7.22';

/** Lo que hizo cada entrada del historial, en una frase. Si la hice yo, en segunda persona. */
function textoDe(g, h, yo) {
  const c = `<b>${esc(h.concepto ?? '')}</b>`;
  const v = (el, tu) => (yo ? tu : el);
  switch (h.tipo) {
    case 'alta': return `${v('añadió', 'añadiste')} ${c} · ${formato(h.despues)}`;
    case 'edicion':
      if (h.vuelta) return `${v('devolvió', 'devolviste')} ${c} a como estaba${h.antes !== h.despues ? `: ${formato(h.antes)} → ${formato(h.despues)}` : ''}`;
      return `${v('editó', 'editaste')} ${c}${h.antes !== h.despues ? `: ${formato(h.antes)} → ${formato(h.despues)}` : ''}`;
    case 'edicion-aprobada': return `${v('aprobó', 'aprobaste')} la edición de ${c}`;
    case 'borrado': return `${v('eliminó', 'eliminaste')} ${c} · ${formato(h.despues)}`;
    case 'restauracion': return `${v('restauró', 'restauraste')} ${c} · ${formato(h.despues)}`;
    case 'revision': return `${v('pidió', 'pediste')} revisar ${c}${h.nota ? `: «${esc(h.nota)}»` : ''}${propone(g, h)}`;
    case 'revision-cerrada': return `${v('cerró', 'cerraste')} la revisión de ${c}`;
    case 'revision-retirada': return `${v('retiró', 'retiraste')} la petición de revisar ${c}`;
    case 'cambio-aceptado':
      // Las entradas de antes del 08/12/2026 solo guardaban cuántas personas quedaban.
      if (h.entre == null) return `${v('aceptó', 'aceptaste')} el cambio en ${c}: ahora entre ${h.despues}`;
      return `${v('aceptó', 'aceptaste')} el cambio en ${c}${h.antes !== h.despues ? `: ${formato(h.antes)} → ${formato(h.despues)}` : ''}${h.quitar ? `${h.antes !== h.despues ? ',' : ':'} sale ${esc(A.quien(g, h.quitar))}` : ''}`;
    case 'pago': return `${v('marcó', 'marcaste')} un pago: ${esc(A.quien(g, h.pago?.de))} → ${esc(A.quien(g, h.pago?.a))} · ${formato(h.despues)}`;
    case 'pago-quitado': return `${v('desmarcó', 'desmarcaste')} un pago: ${esc(A.quien(g, h.pago?.de))} → ${esc(A.quien(g, h.pago?.a))} · ${formato(h.despues)}`;
    case 'miembro': return `${v('se unió', 'te uniste')} al grupo con el enlace`;
    case 'grupo': return `${v('creó', 'creaste')} el grupo${h.despues ? ` y ${v('añadió', 'añadiste')} a ${cuantos(h.despues, 'persona', 'personas')}` : ''}`;
    default: return '';
  }
}

/** Lo propuesto en una petición de revisión, para el historial: «· propone 60,00 € → 45,00 €, sin Leo». */
function propone(g, h) {
  const partes = [h.despues != null ? `${formato(h.antes)} → ${formato(h.despues)}` : '', h.quitar ? `sin ${esc(A.quien(g, h.quitar))}` : ''].filter(Boolean);
  return partes.length ? ` · propone ${partes.join(', ')}` : '';
}

/** Tabla del antes y el después de una revisión pendiente (SPEC 3.6). */
function cambioDe(g, p) {
  const fila = (que, antes, despues) => `<div class="fila entre"><span class="mut">${que}</span><span>${antes} → <b>${despues}</b></span></div>`;
  return `<div class="cambio-propuesto">
    ${p.importe[0] !== p.importe[1] ? fila('Importe', formato(p.importe[0]), formato(p.importe[1])) : ''}
    ${p.fuera ? fila('Personas', `entre ${p.personas[0]}`, `entre ${p.personas[1]}, sin ${esc(A.quien(g, p.fuera))}`) : ''}
    ${p.sinFijos ? fila('Reparto', 'a medida', 'a partes iguales') : ''}
    ${p.parte[0] != null || p.parte[1] != null ? fila(p.fijos[0] || p.fijos[1] ? 'El resto, cada uno' : 'Por persona', p.parte[0] == null ? '—' : formato(p.parte[0]), p.parte[1] == null ? '—' : formato(p.parte[1])) : ''}</div>`;
}

/** Antes y después de una edición en revisión (SPEC 3.6): solo lo que ha cambiado. */
function edicionDe(g, x) {
  const c = A.comparaEdicion(x.revision.antes, x);
  const fila = (que, antes, despues) => `<div class="fila entre"><span class="mut">${que}</span><span>${antes} → <b>${despues}</b></span></div>`;
  const quien = (id) => esc(A.quien(g, id));
  const cat = (id) => (CATS[id] ?? (id === 'ia' ? { n: 'IA automática' } : CATS.otros)).n;
  const personas = c.personas && [c.personas.sale.length ? `sin ${c.personas.sale.map(quien).join(', ')}` : '', c.personas.entra.length ? `con ${c.personas.entra.map(quien).join(', ')}` : ''].filter(Boolean).join(', ');
  return `<div class="cambio-propuesto">
    ${c.concepto ? fila('Concepto', esc(c.concepto[0]), esc(c.concepto[1])) : ''}
    ${c.importe ? fila('Importe', formato(c.importe[0]), formato(c.importe[1])) : ''}
    ${c.pagador ? fila('Pagó', quien(c.pagador[0]), quien(c.pagador[1])) : ''}
    ${c.personas ? fila('Personas', `entre ${c.personas.cuantas[0]}`, `entre ${c.personas.cuantas[1]}, ${personas}`) : ''}
    ${c.reparto ? fila('Reparto', c.reparto[0] ? 'a medida' : 'a partes iguales', c.reparto[1] ? 'a medida' : 'a partes iguales') : ''}
    ${c.parte && (x.participantes.length > 1 || x.revision.antes.participantes.length > 1) ? fila(x.fijos || x.revision.antes.fijos ? 'El resto, cada uno' : 'A cada uno', c.parte[0] == null ? '—' : formato(c.parte[0]), c.parte[1] == null ? '—' : formato(c.parte[1])) : ''}
    ${c.categoria ? fila('Categoría', cat(c.categoria[0]), cat(c.categoria[1])) : ''}
    ${c.ticket ? fila('Foto del ticket', c.ticket[0] ? 'con foto' : 'sin foto', !c.ticket[1] ? 'quitada' : c.ticket[0] ? 'cambiada' : 'añadida') : ''}</div>`;
}

/** Tarjeta de una edición pendiente: la revisa cualquiera menos quien la hizo. */
function tarjetaEdicion(g, x) {
  const mia = x.revision.autor === g.yo;
  const botones = mia
    ? '<p class="mut">Esperando a que otra persona lo revise.</p>'
    : `<div class="botones"><button class="btn pri" data-a="aprobar" data-v="${x.id}">Aprobar</button><button class="btn" data-a="como-estaba" data-v="${x.id}">Volver a como estaba</button></div>`;
  return `<div class="card aire revision"><div class="fila entre t"><span class="g">${esc(x.concepto)}</span><span>${formato(x.importe)}</span></div>
    <p class="peq">${mia ? 'Lo editaste' : `${esc(A.miembro(g, x.revision.autor).nombre)} lo editó`}. Ya cuenta así en los saldos.</p>${edicionDe(g, x)}${botones}</div>`;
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
      if (x.revision.tipo === 'edicion') return tarjetaEdicion(g, x);
      // Petición de revisión de antes del 10/12/2026.
      const r = x.revision;
      const mia = r.autor === g.yo;
      const pide = `${mia ? 'Pides' : `${esc(A.miembro(g, r.autor).nombre)} pide`} revisarlo${r.mensaje ? `: «${esc(r.mensaje)}»` : '.'}`;
      const p = A.propuesta(x);
      // Decide cualquiera menos quien la pidió; quien la pidió puede retirarla.
      const botones = mia
        ? `<p class="mut">Esperando a que otra persona la revise.</p><div class="botones"><button class="btn" data-a="dejar" data-v="${x.id}">Retirar la petición</button></div>`
        : p.hay
          ? `<div class="botones"><button class="btn pri" data-a="aceptar" data-v="${x.id}">Aceptar cambio</button><button class="btn" data-a="dejar" data-v="${x.id}">Dejar como está</button></div>`
          : `<div class="botones"><button class="btn pri" data-a="dejar" data-v="${x.id}">Marcar como revisado</button></div>`;
      return `<div class="card aire revision"><div class="fila entre t"><span class="g">${esc(x.concepto)}</span><span>${formato(x.importe)}</span></div><p class="peq">${pide}</p>${p.hay ? cambioDe(g, p) : ''}${botones}</div>`;
    }).join('')}
    <div class="sec">Historial de cambios</div>
    <div class="card">${historial.map((h) => {
      // En un alta, quien apunta puede no ser quien paga: se dice quién pagó y se enseña a la derecha.
      const pagador = h.tipo === 'alta' ? g.gastos.find((x) => x.id === h.gasto)?.pagador : null;
      return `<div class="row arriba">${avatar(A.miembro(g, h.autor), 32)}
      <span class="g peq">${esc(A.quien(g, h.autor))} ${textoDe(g, h, h.autor === g.yo)}<br><span class="mut">${pagador ? `${pagador === g.yo ? 'Pagaste tú' : `Pagó ${esc(A.miembro(g, pagador).nombre)}`} · ` : ''}${momento(h.hora)}</span></span>
      ${pagador ? `<span class="paga">${avatar(A.miembro(g, pagador), 28)}pagó</span>` : ''}
      ${restaurable.has(h.id) ? `<button class="chip t44" data-a="restaurar" data-v="${h.gasto}">Restaurar</button>` : ''}</div>`;
    }).join('') || '<div class="row mut">Aquí aparecerá todo lo que pase en el grupo.</div>'}</div>`;
}
