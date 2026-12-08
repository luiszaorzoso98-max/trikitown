// Pruebas de los importes a mano (docs/SPEC.md 3.3 y 5, reglas 2b y 2c). Ejecutar con: node --test web/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { partes, partesDe, saldos, cuadre, fijosValidos, propuesta } from '../src/domain/saldos.js';

const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const M = ['ana', 'bea', 'carlos', 'dani'];

test('100,00 € con Ana a 25,00: el resto, 25,00 cada uno', () => {
  assert.deepEqual(partes(10000, M, M, { ana: 4000 }), { ana: 4000, bea: 2000, carlos: 2000, dani: 2000 });
  assert.deepEqual(partes(10000, M, M, { ana: 2500 }), { ana: 2500, bea: 2500, carlos: 2500, dani: 2500 });
});

test('los céntimos que sobran del resto van a los primeros sin fijo por orden fijo', () => {
  // 100,00 − 30,00 = 70,00 entre 3 = 23,34 + 23,33 + 23,33
  const p = partes(10000, ['dani', 'carlos', 'bea', 'ana'], M, { bea: 3000 });
  assert.deepEqual(p, { ana: 2334, bea: 3000, carlos: 2333, dani: 2333 });
  assert.equal(suma(p), 10000);
});

test('todos con fijo que suman el total; un fijo de 0 vale', () => {
  assert.deepEqual(partes(3000, ['a', 'b'], ['a', 'b'], { a: 1000, b: 2000 }), { a: 1000, b: 2000 });
  assert.deepEqual(partes(3000, ['a', 'b', 'c'], ['a', 'b', 'c'], { c: 0 }), { a: 1500, b: 1500, c: 0 });
});

test('fijos que no cuadran se ignoran: a partes iguales y la suma no se rompe', () => {
  assert.deepEqual(partes(1000, ['a', 'b'], ['a', 'b'], { a: 1500 }), { a: 500, b: 500 }); // se pasan
  assert.deepEqual(partes(1000, ['a', 'b'], ['a', 'b'], { a: 300, b: 300 }), { a: 500, b: 500 }); // todos y no suman
  assert.deepEqual(partes(1000, ['a', 'b'], ['a', 'b'], { a: 2.5, b: -1 }), { a: 500, b: 500 }); // no son céntimos
  assert.deepEqual(partes(1000, ['a', 'b'], ['a', 'b'], { z: 400 }), { a: 500, b: 500 }); // fuera del reparto
});

test('cuadre: lo que queda, entre cuántos y los errores', () => {
  assert.deepEqual(cuadre(10000, M, { ana: 2500 }), { fijos: { ana: 2500 }, libres: ['bea', 'carlos', 'dani'], resto: 7500, error: null, diferencia: 7500, cada: 2500 });
  const pasa = cuadre(1000, ['a', 'b'], { a: 1500 });
  assert.equal(pasa.error, 'pasa');
  assert.equal(pasa.diferencia, 500);
  const falta = cuadre(1000, ['a', 'b'], { a: 300, b: 300 });
  assert.equal(falta.error, 'cuadra');
  assert.equal(falta.diferencia, 400);
  assert.equal(falta.cada, null);
  assert.equal(fijosValidos(1000, ['a', 'b'], {}), null);
  assert.equal(fijosValidos(1000, ['a', 'b'], { a: 1500 }), null);
  assert.deepEqual(fijosValidos(1000, ['a', 'b'], { a: 700, z: 5 }), { a: 700 });
});

test('saldos con importes a mano: suma cero al céntimo', () => {
  const r = saldos(M, [
    { importe: 10001, pagador: 'ana', participantes: M, fijos: { bea: 4000 } },
    { importe: 3333, pagador: 'bea', participantes: ['ana', 'carlos'], fijos: { carlos: 1000 } },
  ]);
  assert.deepEqual(r.parte, { ana: 2001 + 2333, bea: 4000, carlos: 2000 + 1000, dani: 2000 });
  assert.equal(suma(r.saldo), 0);
  assert.deepEqual(partesDe({ importe: 900, participantes: ['a', 'b'], fijos: { b: 100 } }, ['a', 'b']), { a: 800, b: 100 });
});

test('revisión: quien sale pierde su fijo y, si con el importe nuevo no caben, vuelve a partes iguales', () => {
  const g = { importe: 10000, participantes: M, fijos: { ana: 4000, bea: 1000 } };
  const sacarBea = propuesta({ ...g, revision: { quitar: 'bea' } });
  assert.deepEqual(sacarBea.fijos, [{ ana: 4000, bea: 1000 }, { ana: 4000 }]);
  assert.equal(sacarBea.sinFijos, false);
  assert.deepEqual(sacarBea.parte, [2500, 3000]);
  const bajar = propuesta({ ...g, revision: { importe: 4500 } });
  assert.equal(bajar.fijos[1], null);
  assert.equal(bajar.sinFijos, true);
  assert.deepEqual(bajar.parte, [2500, 1125]);
  const subir = propuesta({ ...g, revision: { importe: 12000 } });
  assert.deepEqual(subir.fijos[1], { ana: 4000, bea: 1000 });
  assert.equal(subir.parte[1], 3500);
});

// supabase/ vive solo en el Mac, fuera del repositorio web/: si no está, la prueba se salta.
const copiaServidor = new URL('../../supabase/functions/_shared/saldos.js', import.meta.url);
test('la copia del servidor es el mismo cálculo que la web', { skip: !existsSync(copiaServidor) }, () => {
  const web = readFileSync(new URL('../src/domain/saldos.js', import.meta.url), 'utf8');
  const servidor = readFileSync(copiaServidor, 'utf8');
  assert.equal(servidor.trimEnd(), web.slice(0, web.indexOf('/**\n * Lo que cambiaría si se acepta una revisión')).trimEnd());
});
