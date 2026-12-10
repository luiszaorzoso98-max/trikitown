import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limpiaGrupo } from '../src/domain/limpieza.js';
import { grupoDemo } from '../src/lib/demo.js';

const P = '"><img src=x id=xss>';

test('el grupo de ejemplo pasa sin cambios', () => {
  const g = grupoDemo();
  assert.deepEqual(limpiaGrupo(structuredClone(g)), g);
});

test('lo que no es un grupo no se usa', () => {
  for (const x of [null, 'hola', [], {}, { id: P }]) assert.equal(limpiaGrupo(x), null);
});

test('identificadores y colores con código se quitan o se corrigen', () => {
  const g = grupoDemo();
  g.miembros.push({ id: 'z' + P, nombre: 'Zed', color: 1 });
  g.miembros[1].color = '7' + P;
  g.miembros[2].avatar = P.repeat(3);
  const l = limpiaGrupo(g);
  assert.equal(l.miembros.length, 6);
  assert.equal(l.miembros[1].color, 1);
  assert.equal(l.miembros[2].avatar, undefined);
  assert.ok(!JSON.stringify(l.miembros).includes('<img'));
});

test('categoría, fecha e importe raros se corrigen', () => {
  const g = grupoDemo();
  Object.assign(g.gastos[0], { categoria: 'taxi' + P, fecha: '2026-11-05' + P, importe: -500 });
  g.gastos[1].importe = '100' + P;
  g.gastos[2].importe = 12.5;
  const l = limpiaGrupo(g);
  assert.equal(l.gastos[0].categoria, 'otros');
  assert.equal(l.gastos[0].fecha, '2026-11-05');
  assert.equal(l.gastos[0].importe, 0);
  assert.equal(l.gastos[1].importe, 0);
  assert.equal(l.gastos[2].importe, 0);
});

test('referencias a personas que no son del grupo se quitan', () => {
  const g = grupoDemo();
  g.gastos[0].pagador = 'nadie';
  g.gastos[1].participantes = ['tu', 'nadie', P];
  g.gastos[2].participantes = ['nadie'];
  g.gastos[3].revision = { autor: 'ana', mensaje: 'x', quitar: P, importe: -3 };
  const l = limpiaGrupo(g);
  assert.equal(l.gastos.length, g.gastos.length - 2); // sin pagador válido o sin nadie en el reparto
  assert.deepEqual(l.gastos.find((x) => x.id === g.gastos[1].id).participantes, ['tu']);
  assert.deepEqual(l.gastos.find((x) => x.id === g.gastos[3].id).revision, { autor: 'ana', mensaje: 'x', quitar: null, importe: null });
});

test('una edición en revisión conserva el gasto de antes, limpio; sin él no hay revisión', () => {
  const g = grupoDemo();
  g.gastos[4].revision = { tipo: 'edicion', autor: 'ana', antes: { concepto: 'x'.repeat(500), importe: -5, pagador: 'dani', participantes: ['dani', 'nadie', P], fijos: { dani: 100, nadie: 5 }, categoria: P, extra: P } };
  g.gastos[5].revision = { tipo: 'edicion', autor: 'ana', antes: { pagador: 'nadie', participantes: ['dani'] } };
  const l = limpiaGrupo(g);
  assert.deepEqual(l.gastos.find((x) => x.id === g.gastos[4].id).revision, {
    tipo: 'edicion', autor: 'ana', antes: { concepto: 'x'.repeat(120), importe: 0, pagador: 'dani', participantes: ['dani'], fijos: { dani: 100 }, categoria: 'otros' },
  });
  assert.equal(l.gastos.find((x) => x.id === g.gastos[5].id).revision, null);
});

test('historial y pagos marcados con código se limpian', () => {
  const g = grupoDemo();
  g.historial.push({ id: P, autor: P, tipo: 'alta', gasto: P, concepto: 'x', antes: null, despues: -1, hora: P });
  g.historial.push({ tipo: '<b>' });
  g.pagados.push(P, 'dani>ana:1' + P);
  const l = limpiaGrupo(g);
  const h = l.historial.at(-1);
  assert.deepEqual([h.id, h.autor, h.gasto, h.despues, h.hora], [null, null, null, null, null]);
  assert.equal(l.historial.length, g.historial.length - 1);
  assert.equal(l.pagados.length, g.pagados.length - 2);
});

test('nombres y textos largos se acortan', () => {
  const g = grupoDemo();
  g.nombre = 'x'.repeat(500);
  g.miembros[0].nombre = 'y'.repeat(500);
  const l = limpiaGrupo(g);
  assert.equal(l.nombre.length, 60);
  assert.equal(l.miembros[0].nombre.length, 40);
});
