// Pestaña Saldos: saldo de cada persona y pagos mínimos para quedar en paz.
import * as A from '../../lib/almacen.js';
import { formato, conSigno } from '../../domain/dinero.js';
import { esc, avatar, cls, cuantos, icono, I } from '../../ui/html.js';

export function tabSaldos(g, k) {
  const mayor = Math.max(1, ...k.orden.map((id) => Math.abs(k.saldo[id])));
  const orden = [...k.orden].sort((a, b) => k.saldo[b] - k.saldo[a]);
  const pendientes = k.pagos.filter((p) => !p.hecho).length;
  const estado = k.pagos.length ? (pendientes ? cuantos(pendientes, 'pago pendiente', 'pagos pendientes') : 'Todo pagado') : 'Nada que liquidar';
  return `<div class="card">${orden.map((id) => `<button class="row" data-a="persona" data-v="${id}">${avatar(A.miembro(g, id), 32)}
      <span class="g"><span class="fila entre"><b>${esc(A.quien(g, id))}</b><b class="${cls(k.saldo[id])}">${k.saldo[id] ? conSigno(k.saldo[id]) : 'en paz'}</b></span>
      <span class="track"><i style="--w:${Math.max(2, (Math.abs(k.saldo[id]) / mayor) * 100)}%;--c:var(${k.saldo[id] < 0 ? '--neg' : '--pos'})"></i></span></span></button>`).join('')}</div>
    <div class="fila entre base"><div class="t">Para quedar en paz</div><div class="mut">${estado}</div></div>
    <div class="card">${k.pagos.map((p) => `<div class="row pago ${p.hecho ? 'hecho' : ''}">
      <span class="g"><span class="t">${esc(A.quien(g, p.de))} → ${esc(A.quien(g, p.a))}</span><span class="mut peq">${formato(p.importe)}</span></span>
      <button class="chip t44 ${p.hecho ? 'hecho' : ''}" data-a="pagar" data-v="${p.clave}" aria-pressed="${p.hecho}">${p.hecho ? `Pagado${icono(I.hecho)}` : 'Marcar pagado'}</button></div>`).join('') || '<div class="row mut">Estáis en paz.</div>'}</div>
    <p class="mut">El cálculo reduce los pagos al mínimo posible. Si cambia un gasto, se recalculan.</p>`;
}
