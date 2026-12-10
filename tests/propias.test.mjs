// Pruebas de las categorías propias del grupo (SPEC 3.3 y 4): node --test web/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import { buscaOAnade, propiasValidas, fusionaPropias, propiasParaElegir, nombrePropio, MAX_PROPIAS } from '../src/domain/propias.js';
import { limpiaGrupo } from '../src/domain/limpieza.js';
import { fusiona } from '../src/domain/fusion.js';

const FIJAS = [{ id: 'rest', n: 'Restaurantes' }, { id: 'otros', n: 'Otros' }];

test('propias: escribir una nueva la añade con un color; repetirla con otras mayúsculas o tildes elige la misma', () => {
  const r = buscaOAnade([], '  Gasolina   del  coche ', 'p-aaaa', FIJAS);
  assert.equal(r.id, 'p-aaaa');
  assert.equal(r.nueva, true);
  assert.deepEqual(r.propias, [{ id: 'p-aaaa', n: 'Gasolina del coche', c: 5 }]);
  const otra = buscaOAnade(r.propias, 'GASOLINA DEL COCHÉ', 'p-bbbb', FIJAS);
  assert.equal(otra.id, 'p-aaaa');
  assert.equal(otra.nueva, false);
  assert.equal(otra.propias.length, 1);
});

test('propias: escribir el nombre de una categoría de siempre elige esa, sin crear otra', () => {
  const r = buscaOAnade([], 'restaurantes', 'p-aaaa', FIJAS);
  assert.deepEqual(r, { id: 'rest', propias: [], nueva: false });
});

test('propias: vacío no vale; con 5 no se crea la sexta, pero sí se elige una que ya existe', () => {
  assert.deepEqual(buscaOAnade([], '   ', 'p-aaaa'), { error: 'vacio' });
  let propias = [];
  for (let i = 0; i < MAX_PROPIAS; i++) propias = buscaOAnade(propias, `Cosa ${i}`, `p-cosa${i}`).propias;
  assert.equal(propias.length, 5);
  assert.equal(new Set(propias.map((p) => p.c)).size, 5, 'cada una con su color');
  assert.deepEqual(buscaOAnade(propias, 'Otra más', 'p-zzzz'), { error: 'lleno' });
  assert.equal(buscaOAnade(propias, 'cosa 2', 'p-zzzz').id, 'p-cosa2');
});

test('propias: el nombre se corta a 24 caracteres', () => {
  assert.equal(nombrePropio('x'.repeat(40)).length, 24);
});

test('propias: al leer un grupo se quitan las mal formadas y los ids repetidos', () => {
  const r = propiasValidas([
    { id: 'p-aaaa', n: 'Gasolina', c: 5 },
    { id: 'p-aaaa', n: 'Repetida', c: 1 },
    { id: 'rest', n: 'Id de las fijas', c: 1 },
    { id: 'p-bbbb', n: '   ', c: 1 },
    { id: 'p-cccc', n: 'Color raro', c: 99 },
    { id: 'p-<img>', n: 'Id raro', c: 1 },
    'texto',
  ]);
  assert.deepEqual(r, [{ id: 'p-aaaa', n: 'Gasolina', c: 5 }, { id: 'p-cccc', n: 'Color raro', c: 5 }]);
  assert.deepEqual(propiasValidas('nada'), []);
});

test('propias: dos móviles crean a la vez y no se pierde ninguna; la lista para elegir no repite nombres', () => {
  const remotas = [{ id: 'p-aaaa', n: 'Gasolina', c: 5 }];
  const locales = [{ id: 'p-aaaa', n: 'Gasolina', c: 5 }, { id: 'p-bbbb', n: 'gasolina', c: 1 }, { id: 'p-cccc', n: 'Peajes', c: 3 }];
  const todas = fusionaPropias(remotas, locales);
  assert.deepEqual(todas.map((p) => p.id), ['p-aaaa', 'p-bbbb', 'p-cccc']);
  assert.deepEqual(propiasParaElegir(todas).map((p) => p.id), ['p-aaaa', 'p-cccc']);
});

test('propias: la limpieza respeta un gasto con categoría propia y manda a "otros" una que no existe', () => {
  const g = limpiaGrupo({
    id: 'g1',
    miembros: [{ id: 'a', nombre: 'Ana' }],
    categorias: [{ id: 'p-aaaa', n: 'Gasolina', c: 5 }],
    gastos: [
      { id: 'x1', pagador: 'a', participantes: ['a'], importe: 100, categoria: 'p-aaaa', catIA: 'p-aaaa' },
      { id: 'x2', pagador: 'a', participantes: ['a'], importe: 100, categoria: 'p-borrada' },
    ],
    historial: [],
  });
  assert.equal(g.gastos[0].categoria, 'p-aaaa');
  assert.equal(g.gastos[0].catIA, 'otros', 'la automática no usa las propias');
  assert.equal(g.gastos[1].categoria, 'otros');
  assert.deepEqual(g.categorias, [{ id: 'p-aaaa', n: 'Gasolina', c: 5 }]);
  assert.equal('categorias' in limpiaGrupo({ id: 'g2', miembros: [], gastos: [], historial: [] }), false, 'no se añade el campo si no estaba');
});

test('propias: la fusión de grupos suma las categorías de los dos lados', () => {
  const base = { id: 'g1', nombre: 'L', codigo: 'ABC123', miembros: [], gastos: [], historial: [], pagados: [] };
  const r = fusiona({ ...base, yo: 'a', categorias: [{ id: 'p-bbbb', n: 'Peajes', c: 1 }] }, { ...base, categorias: [{ id: 'p-aaaa', n: 'Gasolina', c: 5 }] });
  assert.deepEqual(r.categorias.map((p) => p.id), ['p-aaaa', 'p-bbbb']);
  assert.equal('categorias' in fusiona({ ...base, yo: 'a' }, base), false);
});
