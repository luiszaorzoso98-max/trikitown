// Pestaña Gráficas: tres cifras, quién ha pagado, categorías y gasto por día.
import * as A from '../../lib/almacen.js';
import { CATS } from '../../lib/categorias.js';
import { diaCorto } from '../../lib/fechas.js';
import { formato } from '../../domain/dinero.js';
import { esc } from '../../ui/html.js';

const DIAS_VISIBLES = 7;
const pct = (parte, total) => Math.round((parte / (total || 1)) * 100);

export function tabGraficas(g, k) {
  const n = g.miembros.length || 1;
  const cifras = [['Total', formato(k.total)], ['Por persona', formato(Math.round(k.total / n))], ['Gastos', k.vivos.length]];
  const mayorPago = Math.max(1, ...k.orden.map((id) => k.pagado[id]));
  const pagadores = [...k.orden].sort((a, b) => k.pagado[b] - k.pagado[a]);

  const porCat = {};
  for (const x of k.vivos) porCat[A.catDe(x)] = (porCat[A.catDe(x)] ?? 0) + x.importe;
  const cats = Object.keys(porCat).sort((a, b) => porCat[b] - porCat[a]);

  const porDia = {};
  for (const x of k.vivos) porDia[x.fecha] = (porDia[x.fecha] ?? 0) + x.importe;
  const dias = Object.keys(porDia).sort().slice(-DIAS_VISIBLES);
  const mayorDia = Math.max(1, ...dias.map((d) => porDia[d]));

  return `<div class="kpis">${cifras.map(([t, v]) => `<div class="card kpi"><div class="mut">${t}</div><b>${v}</b></div>`).join('')}</div>
    <div class="card aire"><div class="t">Quién ha pagado</div>
      ${pagadores.map((id) => `<div><div class="fila entre peq"><b>${esc(A.quien(g, id))}</b><b>${formato(k.pagado[id])} · ${pct(k.pagado[id], k.total)} %</b></div>
        <div class="track"><i style="--w:${(k.pagado[id] / mayorPago) * 100}%;--c:var(--av-${A.miembro(g, id).color})"></i></div></div>`).join('')}</div>
    <div class="card aire"><div class="t">En qué se ha ido</div>
      ${cats.length ? `<div class="stack">${cats.map((c) => `<i style="--w:${(porCat[c] / (k.total || 1)) * 100}%;--c:var(${CATS[c].c})"></i>`).join('')}</div>
      <div class="leyenda">${cats.map((c) => `<div><i style="--c:var(${CATS[c].c})"></i>${CATS[c].n}<span class="mut">${formato(porCat[c])} · ${pct(porCat[c], k.total)} %</span></div>`).join('')}</div>` : '<p class="mut">Aún no hay gastos que repartir en categorías.</p>'}
      <p class="mut">La IA asigna la categoría a partir de la descripción. Puedes corregirla al editar un gasto.</p></div>
    <div class="card aire"><div class="t">Gasto por día</div>
      ${dias.length ? `<div class="days">${dias.map((d) => `<div><b>${Math.round(porDia[d] / 100)} €</b><i style="--h:${Math.max(3, (porDia[d] / mayorDia) * 96)}px"></i><span class="mut">${diaCorto(d)}</span></div>`).join('')}</div>` : '<p class="mut">Sin gastos todavía.</p>'}</div>`;
}
