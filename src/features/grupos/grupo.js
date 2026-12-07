// Pantalla de grupo: cabecera con el saldo propio, las cuatro pestañas, botón flotante y barra inferior.
import { rango } from '../../lib/fechas.js';
import { formato, conSigno } from '../../domain/dinero.js';
import { esc, icono, I, cls, cuantos } from '../../ui/html.js';
import { tabGastos } from '../gastos/lista.js';
import { tabSaldos } from '../saldos/saldos.js';
import { tabGraficas } from '../graficas/graficas.js';
import { tabActividad } from '../actividad/actividad.js';

const PESTANAS = [
  ['gastos', 'Gastos', I.gastos, tabGastos],
  ['saldos', 'Saldos', I.saldos, tabSaldos],
  ['graficas', 'Gráficas', I.graficas, tabGraficas],
  ['actividad', 'Actividad', I.actividad, tabActividad],
];

export function pintaGrupo(g, k, V) {
  const [, titulo, , pinta] = PESTANAS.find((p) => p[0] === V.pestana) ?? PESTANAS[0];
  const mio = k.saldo[g.yo] ?? 0;
  const fechas = k.vivos.map((x) => x.fecha).sort();
  const sub = [fechas.length ? rango(fechas[0], fechas.at(-1)) : null, cuantos(g.miembros.length, 'persona', 'personas')].filter(Boolean).join(' · ');
  const pendientes = k.vivos.some((x) => x.revision);
  const cabecera = V.pestana === 'gastos'
    ? `<div class="centro"><div class="peq t mut">${mio ? 'Tu saldo' : 'Estás en paz'}</div>
        <div class="big saldo halo ${cls(mio)}" style="--c:var(${mio > 0 ? '--pos' : mio < 0 ? '--neg' : '--acc'})" data-count="${Math.abs(mio)}" data-signo="${mio > 0 ? '+' : mio < 0 ? '−' : ''}">${conSigno(mio)}</div>
        <div class="mut peq">Total del grupo ${formato(k.total)} · Tu parte ${formato(k.parte[g.yo] ?? 0)}</div></div>
      <div class="acts"><button class="act" data-a="pestana" data-v="saldos"><i>${icono(I.saldos)}</i>Liquidar</button>
        <button class="act" data-a="invitar"><i>${icono(I.invitar)}</i>Invitar</button>
        <button class="act" data-a="persona" data-v="${g.yo}"><i>${icono(I.persona)}</i>Mi ficha</button></div>`
    : `<h1 class="titulo">${titulo}</h1>`;
  return `<div class="scroll con-nav">
      <div class="fila"><button class="round" data-a="atras" aria-label="Volver a inicio">${icono(I.atras)}</button><div class="g"><h1>${esc(g.nombre)}</h1><div class="mut">${sub}</div></div><button class="round" data-a="ajustes" aria-label="Ajustes">${icono(I.ajustes)}</button></div>
      ${cabecera}
      ${pinta(g, k, V)}
    </div>
    <button class="fab" data-a="nuevo" aria-label="Añadir gasto">${icono(I.mas)}</button>
    <nav class="nav" aria-label="Secciones del grupo"><i class="ind" style="--a:${Math.max(0, PESTANAS.findIndex((p) => p[0] === V.pestana)) * 100}%;--de:${Math.max(0, PESTANAS.findIndex((p) => p[0] === (V.antes ?? V.pestana))) * 100}%"></i>${PESTANAS.map(([id, nombre, d]) => `<button class="${V.pestana === id ? 'on' : ''}" data-a="pestana" data-v="${id}"${V.pestana === id ? ' aria-current="page"' : ''}>${icono(d)}${nombre}${id === 'actividad' && pendientes ? '<i class="dot" aria-label="Hay revisiones pendientes"></i>' : ''}</button>`).join('')}</nav>`;
}
