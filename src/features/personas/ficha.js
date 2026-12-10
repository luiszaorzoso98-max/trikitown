// Ficha de persona: pagado, lo que le toca, su parte en cada gasto y pagos pendientes.
import * as A from '../../lib/almacen.js?v=0.7.23';
import { catInfo } from '../../lib/categorias.js?v=0.7.23';
import { diaCorto } from '../../lib/fechas.js?v=0.7.23';
import { partesDe } from '../../domain/saldos.js?v=0.7.23';
import { formato, conSigno } from '../../domain/dinero.js?v=0.7.23';
import { esc, avatar, cls, cuantos, icono, I } from '../../ui/html.js?v=0.7.23';
import { filaGasto } from '../gastos/lista.js?v=0.7.23';

export function pintaPersona(g, k, V) {
  const id = V.persona;
  const yo = id === g.yo;
  const m = A.miembro(g, id);
  const pagados = k.vivos.filter((x) => x.pagador === id).sort((a, b) => (a.creado < b.creado ? 1 : -1));
  const suyos = k.vivos
    .filter((x) => x.participantes.includes(id))
    .map((x) => [x, partesDe(x, k.orden)[id]])
    .sort((a, b) => b[1] - a[1]);
  const cobra = k.pagos.filter((p) => p.a === id && !p.hecho);
  const paga = k.pagos.filter((p) => p.de === id && !p.hecho);
  const cifras = [[yo ? 'Has pagado' : 'Ha pagado', formato(k.pagado[id] ?? 0), ''], [yo ? 'Te toca' : 'Le toca', formato(k.parte[id] ?? 0), ''], ['Saldo', conSigno(k.saldo[id] ?? 0), cls(k.saldo[id] ?? 0)]];
  const lista = (titulo, pagos, texto) => (pagos.length ? `<div class="sec">${titulo}</div><div class="card">${pagos.map((p) => `<div class="row entre"><span>${texto(p)}</span><b>${formato(p.importe)}</b></div>`).join('')}</div>` : '');
  return `<div class="scroll">
    <div class="fila"><button class="round" data-a="atras" aria-label="Volver al grupo">${icono(I.atras)}</button>
      ${yo ? `<button class="elige" data-a="av-ficha" aria-label="Cambiar tu avatar">${avatar(m, 44)}</button>` : avatar(m, 44)}
      <div class="g"><h1>${esc(yo ? `${m.nombre} (tú)` : m.nombre)}</h1><div class="mut">${esc(g.nombre)}${yo ? ' · toca el avatar para cambiarlo' : ''}</div></div></div>
    <div class="kpis">${cifras.map(([t, v, c]) => `<div class="card kpi"><div class="mut">${t}</div><b class="${c}">${v}</b></div>`).join('')}</div>
    <div class="sec">${yo ? 'Has pagado' : 'Ha pagado'} · ${cuantos(pagados.length, 'gasto', 'gastos')}</div>
    <div class="card">${pagados.map((x) => filaGasto(g, x, diaCorto(x.fecha))).join('') || '<div class="row mut">Todavía sin pagos.</div>'}</div>
    <div class="sec">${yo ? 'Tu parte' : 'Su parte'} en cada gasto · ${suyos.length}</div>
    <div class="card">${suyos.map(([x, c]) => {
      const cat = catInfo(g, A.catDe(x));
      return `<div class="row"><span class="ic peq" style="--c:var(${cat.c})" role="img" aria-label="${esc(cat.n)}">${icono(cat.d)}</span><span class="g"><span class="t">${esc(x.concepto)}</span><span class="mut">${esc(cat.n)}</span></span><b>${formato(c)}</b></div>`;
    }).join('')}
      <div class="row entre total"><span>Total</span><span>${formato(k.parte[id] ?? 0)}</span></div></div>
    ${lista(yo ? 'Te tienen que pagar' : 'Le tienen que pagar', cobra, (p) => esc(A.quien(g, p.de)))}
    ${lista(yo ? 'Tienes que pagar' : 'Tiene que pagar', paga, (p) => `A ${esc(p.a === g.yo ? 'ti' : A.miembro(g, p.a).nombre)}`)}
  </div>`;
}
