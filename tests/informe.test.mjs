// Pruebas del informe de cierre (SPEC 3.14): node --test web/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { informe, datosDivertidos, textoCartera, FRASES } from '../src/domain/informe.js';
import { grupoDemo } from '../src/lib/demo.js';
import { categoriaPorReglas, CATS } from '../src/lib/categorias.js';
import { diaLargo } from '../src/lib/fechas.js';

const india = () => {
  const g = grupoDemo();
  const gastos = g.gastos.filter((x) => !x.eliminado).map((x) => ({ ...x, cat: categoriaPorReglas(x.concepto) }));
  return { g, inf: informe({ miembros: g.miembros, gastos }) };
};

test('India: total, gastos, fechas y media por persona', () => {
  const { inf } = india();
  assert.equal(inf.total, 256340); // 2.563,40 €, sin el peaje eliminado
  assert.equal(inf.gastos, 36);
  assert.equal(inf.personas, 6);
  assert.deepEqual([inf.desde, inf.hasta], ['2026-11-05', '2026-11-14']);
  assert.equal(inf.porPersona, 42723);
});

test('India: las 3 categorías principales con su porcentaje', () => {
  const { inf } = india();
  assert.deepEqual(inf.categorias, [
    { cat: 'aloj', total: 74400, pct: 29 },
    { cat: 'otros', total: 67140, pct: 26 },
    { cat: 'taxi', total: 55450, pct: 22 },
  ]);
});

test('India: el banco, la cartera, el gasto estrella, el día más caro, el fan y quien más disfrutó', () => {
  const { inf } = india();
  assert.deepEqual(inf.banco, { id: 'ana', total: 78100, veces: 5 }); // hotel, guía, haveli, almuerzo y exceso de equipaje
  assert.deepEqual(inf.cartera, { id: 'dani', total: 17080, veces: 6 }); // seis gastos pequeños
  assert.deepEqual(inf.estrella, { concepto: 'Vuelo interno (rezamos)', importe: 42000, pagador: 'tu' });
  assert.deepEqual(inf.diaTop, { fecha: '2026-11-12', total: 60040 });
  assert.deepEqual(inf.fan, { id: 'paula', cat: 'otros', veces: 5 });
  assert.deepEqual(inf.disfruta, { id: 'marcos', total: 58718 });
});

test('lo que disfruta cada uno sale del reparto al céntimo', () => {
  const M = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const inf = informe({ miembros: M, gastos: [{ concepto: 'Pizza', importe: 1000, pagador: 'a', participantes: ['a', 'b', 'c'], fecha: '2026-01-01', cat: 'rest' }] });
  assert.deepEqual(inf.disfruta, { id: 'a', total: 334 }); // 3,34 + 3,33 + 3,33
});

test('quien no ha pagado nada es la cartera y se dice que no sacó la tarjeta', () => {
  const M = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const x = (importe, pagador) => ({ concepto: 'X', importe, pagador, participantes: ['a', 'b', 'c'], fecha: '2026-01-01', cat: 'otros' });
  const inf = informe({ miembros: M, gastos: [x(3000, 'a'), x(1000, 'b')] });
  assert.deepEqual(inf.cartera, { id: 'c', total: 0, veces: 0 });
  assert.equal(textoCartera(inf.cartera), 'No ha sacado la tarjeta en todo el viaje');
  assert.equal(inf.fan, null); // nadie pagó dos veces lo mismo
  assert.equal(textoCartera({ total: 1050, veces: 1 }).replace(/ /g, ' '), 'Solo sacó la tarjeta una vez: 10,50 €');
});

test('sin gastos no hay informe; con una sola persona no hay cartera', () => {
  assert.equal(informe({ miembros: [{ id: 'a' }], gastos: [] }), null);
  const inf = informe({ miembros: [{ id: 'a' }], gastos: [{ concepto: 'X', importe: 500, pagador: 'a', participantes: ['a'], fecha: '2026-01-01', cat: 'otros' }] });
  assert.equal(inf.cartera, null);
});

test('los datos divertidos rellenan todos los huecos con cualquier combinación de frases', () => {
  const { g, inf } = india();
  const t = { nombre: (id) => g.miembros.find((m) => m.id === id).nombre, categoria: (c) => CATS[c].n, dia: diaLargo };
  const n = Math.max(...Object.values(FRASES).map((f) => f.length));
  for (let i = 0; i < n; i++) {
    const l = datosDivertidos(inf, t, i);
    assert.equal(l.length, 4);
    for (const s of l) assert.ok(!/[{}]|undefined/.test(s), `frase ${i}: ${s}`);
    assert.ok(l[0].includes('Vuelo interno') && l[0].includes('Luis'));
    assert.ok(l[1].includes('jueves 12 nov'));
    assert.ok(l[2].includes('Paula') && l[2].includes('otros'));
    assert.ok(l[3].includes('Marcos'));
  }
  assert.notDeepEqual(datosDivertidos(inf, t, 0), datosDivertidos(inf, t, 1));
});
