// Pruebas del informe de cierre (SPEC 3.14): node --test web/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { informe, datosDivertidos, textoCartera, FRASES } from '../src/domain/informe.js';
import { grupoDemo } from '../src/lib/demo.js';
import { categoriaPorReglas, CATS } from '../src/lib/categorias.js';
import { diaLargo } from '../src/lib/fechas.js';

const lisboa = () => {
  const g = grupoDemo();
  const gastos = g.gastos.filter((x) => !x.eliminado).map((x) => ({ ...x, cat: categoriaPorReglas(x.concepto) }));
  return { g, inf: informe({ miembros: g.miembros, gastos }) };
};

test('Lisboa: total, gastos, fechas y media por persona', () => {
  const { inf } = lisboa();
  assert.equal(inf.total, 374355); // 3.743,55 €, sin el parking eliminado
  assert.equal(inf.gastos, 23);
  assert.equal(inf.personas, 7);
  assert.deepEqual([inf.desde, inf.hasta], ['2026-11-12', '2026-11-16']);
  assert.equal(inf.porPersona, 53479);
});

test('Lisboa: las 3 categorías principales con su porcentaje', () => {
  const { inf } = lisboa();
  assert.deepEqual(inf.categorias, [
    { cat: 'rest', total: 115130, pct: 31 },
    { cat: 'aloj', total: 98000, pct: 26 },
    { cat: 'taxi', total: 96850, pct: 26 },
  ]);
});

test('Lisboa: el banco, la cartera, el gasto estrella, el día más caro, el fan y quien más disfrutó', () => {
  const { inf } = lisboa();
  assert.deepEqual(inf.banco, { id: 'ana', total: 202070, veces: 3 }); // vuelos, apartamento y marisquería
  assert.deepEqual(inf.cartera, { id: 'dani', total: 10510, veces: 2 }); // copas y taxi de vuelta
  assert.deepEqual(inf.estrella, { concepto: 'Apartamento Alfama, 4 noches', importe: 98000, pagador: 'ana' });
  assert.deepEqual(inf.diaTop, { fecha: '2026-11-13', total: 134435 });
  assert.deepEqual(inf.fan, { id: 'tu', cat: 'taxi', veces: 2 }); // empate a 2: gana el primero del orden
  assert.deepEqual(inf.disfruta, { id: 'dani', total: 54963 });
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
  const { g, inf } = lisboa();
  const t = { nombre: (id) => g.miembros.find((m) => m.id === id).nombre, categoria: (c) => CATS[c].n, dia: diaLargo };
  const n = Math.max(...Object.values(FRASES).map((f) => f.length));
  for (let i = 0; i < n; i++) {
    const l = datosDivertidos(inf, t, i);
    assert.equal(l.length, 4);
    for (const s of l) assert.ok(!/[{}]|undefined/.test(s), `frase ${i}: ${s}`);
    assert.ok(l[0].includes('Apartamento Alfama') && l[0].includes('Ana'));
    assert.ok(l[1].includes('viernes 13 nov'));
    assert.ok(l[2].includes('Luis') && l[2].includes('taxis y traslados'));
    assert.ok(l[3].includes('Dani'));
  }
  assert.notDeepEqual(datosDivertidos(inf, t, 0), datosDivertidos(inf, t, 1));
});
