// Pruebas de las estadísticas de uso anónimas (SPEC 3.17): node --test web/tests
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import * as U from '../src/lib/uso.js';

let enviados = [];
let puede = true;
beforeEach(() => {
  enviados = [];
  puede = true;
  U.configura({ envia: (lote) => enviados.push(lote), puede: () => puede });
  U.vacia();
  enviados = [];
});

test('suma por evento, pantalla y tramo y envía todo junto', () => {
  U.anota('gasto-guarda', '', '10a30');
  U.anota('gasto-guarda', '', '10a30');
  U.anota('desliza', '', 'editar');
  U.vacia();
  assert.deepEqual(enviados, [[{ e: 'gasto-guarda', t: '10a30', n: 2 }, { e: 'desliza', t: 'editar', n: 1 }]]);
  U.vacia();
  assert.equal(enviados.length, 1, 'sin nada pendiente no se envía');
});

test('ignora eventos fuera de la lista y textos que no son nombres', () => {
  U.anota('inventado');
  U.anota('pantalla', 'Ana López', '30 €');
  U.vacia();
  assert.deepEqual(enviados, [[{ e: 'pantalla', n: 1 }]]);
});

test('con el interruptor apagado, en el ejemplo o si falla la comprobación, no cuenta', () => {
  puede = false;
  U.anota('abre', '', 'navegador');
  U.configura({ envia: (l) => enviados.push(l), puede: () => { throw new Error('x'); } });
  U.anota('abre');
  U.vacia();
  assert.deepEqual(enviados, []);
});

test('el tiempo va por tramos', () => {
  assert.equal(U.tramoTiempo(3_000), 'menos10');
  assert.equal(U.tramoTiempo(12_000), '10a30');
  assert.equal(U.tramoTiempo(45_000), '30a120');
  assert.equal(U.tramoTiempo(600_000), 'mas120');
});

test('cada pantalla cuenta su tiempo al cambiar, y al pasar a segundo plano', () => {
  U.pantalla('gastos', 0);
  U.pantalla('gastos', 1_000); // repintar la misma no cuenta
  U.pantalla('saldos', 15_000);
  U.pausa(20_000); // envía
  U.sigue(500_000);
  U.pantalla('actividad', 640_000);
  U.vacia();
  assert.deepEqual(enviados, [
    [{ e: 'pantalla', p: 'gastos', t: '10a30', n: 1 }, { e: 'pantalla', p: 'saldos', t: 'menos10', n: 1 }],
    [{ e: 'pantalla', p: 'saldos', t: 'mas120', n: 1 }],
  ]);
});

test('un envío que falla no rompe nada', () => {
  U.configura({ envia: () => Promise.reject(new Error('sin red')), puede: () => true });
  U.anota('abre');
  assert.doesNotThrow(() => U.vacia());
  U.configura({ envia: () => { throw new Error('sin red'); }, puede: () => true });
  U.anota('abre');
  assert.doesNotThrow(() => U.vacia());
});

const dir = new URL('../../supabase/migrations/', import.meta.url);
// La carpeta supabase/ solo está en el Mac de Luis, no en el repositorio publicado.
test('la lista de eventos es la misma que acepta el servidor', { skip: !existsSync(dir) }, () => {
  const sql = readFileSync(new URL(readdirSync(dir).find((f) => f.endsWith('_uso.sql') && !f.includes('sauco')), dir), 'utf8');
  const lista = sql.match(/e not in \(([^)]*)\)/)[1].match(/'([a-z-]+)'/g).map((s) => s.slice(1, -1));
  assert.deepEqual(lista, U.EVENTOS);
});
