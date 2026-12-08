// Pantalla de grupo: cabecera con el saldo propio, las cuatro pestañas, botón flotante y barra inferior.
import { rango } from '../../lib/fechas.js';
import { formato, conSigno } from '../../domain/dinero.js';
import { esc, icono, I, cls, cuantos } from '../../ui/html.js';
import { tabGastos } from '../gastos/lista.js';
import { tabSaldos } from '../saldos/saldos.js';
import { tabGraficas } from '../graficas/graficas.js';
import { tabActividad } from '../actividad/actividad.js';
import * as A from '../../lib/almacen.js';
import { etiquetas } from './inicio.js';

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
      <div class="fila"><button class="round" data-a="atras" aria-label="Volver a inicio">${icono(I.atras)}</button><div class="g"><h1>${esc(g.nombre)}</h1><div class="mut">${etiquetas(g)}${sub}</div></div><button class="round" data-a="opciones" aria-label="Opciones del grupo">${icono(I.opciones)}</button><button class="round" data-a="ajustes" aria-label="Ajustes">${icono(I.ajustes)}</button></div>
      ${V.pestana === 'gastos' ? aviso(g) : ''}
      ${cabecera}
      ${pinta(g, k, V)}
    </div>
    <button class="fab" data-a="nuevo" aria-label="Añadir gasto">${icono(I.mas)}</button>
    <nav class="nav" aria-label="Secciones del grupo"><i class="ind" style="--a:${Math.max(0, PESTANAS.findIndex((p) => p[0] === V.pestana)) * 100}%;--de:${Math.max(0, PESTANAS.findIndex((p) => p[0] === (V.antes ?? V.pestana))) * 100}%"></i>${PESTANAS.map(([id, nombre, d]) => `<button class="${V.pestana === id ? 'on' : ''}" data-a="pestana" data-v="${id}"${V.pestana === id ? ' aria-current="page"' : ''}>${icono(d)}${nombre}${id === 'actividad' && pendientes ? '<i class="dot" aria-label="Hay revisiones pendientes"></i>' : ''}</button>`).join('')}</nav>`;
}

/** Aviso arriba en Gastos: grupo de ejemplo o archivado, con su acción a mano. */
function aviso(g) {
  if (A.esEjemplo(g)) return '<div class="card nota"><p class="mut peq">Grupo de ejemplo con datos inventados. Solo está en este móvil.</p><button class="chip" data-a="quitar-ejemplo">Quitar</button></div>';
  if (A.archivado(g)) return '<div class="card nota"><p class="mut peq">Archivado: ya no cuenta en tu saldo. El resto del grupo lo sigue viendo igual.</p><button class="chip" data-a="desarchivar">Desarchivar</button></div>';
  return '';
}

/** Panel de opciones del grupo (botón ⋯). */
export function hojaOpciones(g) {
  const archivado = A.archivado(g);
  return `<div class="grab"></div><h1>${esc(g.nombre)}</h1>
    ${archivado
      ? '<p class="mut peq">Está archivado: no cuenta en tu saldo total ni en tus deudas. Desarchívalo para que vuelva a contar.</p><button class="btn alto" data-a="desarchivar">Desarchivar</button>'
      : '<p class="mut peq">Archivar lo da por saldado para ti: sigue en Inicio, abajo, pero deja de contar en tu saldo total y en tus deudas. No cambia nada para el resto del grupo. Si alguien apunta un gasto nuevo, vuelve solo.</p><button class="btn alto" data-a="archivar">Archivar</button>'}
    ${A.esEjemplo(g) ? '<button class="btn alto aviso" data-a="quitar-ejemplo">Quitar el ejemplo</button>' : ''}
    <button class="btn alto" data-a="cerrar">Cancelar</button>`;
}
