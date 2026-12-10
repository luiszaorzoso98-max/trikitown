// Pruebas de los cálculos (docs/SPEC.md, sección 5). Ejecutar con: node --test web/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import { partes, saldos, pagosMinimos, clavePago, propuesta, comparaEdicion } from '../src/domain/saldos.js';
import { formato, conSigno, aCentimos, aTeclado, conMiles } from '../src/domain/dinero.js';
import { grupoDemo } from '../src/lib/demo.js';

const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test('caso A: 5 personas, todo entre todos', () => {
  const M = ['tu', 'ana', 'marcos', 'lucia', 'dani'];
  const g = (importe, pagador) => ({ importe, pagador, participantes: M });
  const r = saldos(M, [g(3500, 'tu'), g(48000, 'ana'), g(15000, 'tu'), g(6250, 'marcos'), g(10000, 'lucia'), g(7250, 'dani')]);
  assert.equal(r.total, 90000);
  assert.deepEqual(r.saldo, { tu: 500, ana: 30000, marcos: -11750, lucia: -8000, dani: -10750 });
  assert.deepEqual(pagosMinimos(r.saldo, M), [
    { de: 'marcos', a: 'ana', importe: 11750 },
    { de: 'dani', a: 'ana', importe: 10750 },
    { de: 'lucia', a: 'ana', importe: 7500 },
    { de: 'lucia', a: 'tu', importe: 500 },
  ]);
});

test('céntimos sobrantes: 10,00 € entre 3 van a los primeros por orden fijo', () => {
  assert.deepEqual(partes(1000, ['c', 'a', 'b'], ['a', 'b', 'c']), { a: 334, b: 333, c: 333 });
  assert.deepEqual(partes(1001, ['a', 'b', 'c']), { a: 334, b: 334, c: 333 });
  const r = saldos(['a', 'b', 'c'], [{ importe: 1000, pagador: 'c', participantes: ['a', 'b', 'c'] }]);
  assert.deepEqual(r.saldo, { a: -334, b: -333, c: 667 });
  assert.equal(suma(r.saldo), 0);
});

test('gasto de un solo participante', () => {
  const propio = saldos(['a', 'b'], [{ importe: 895, pagador: 'a', participantes: ['a'] }]);
  assert.deepEqual(propio.saldo, { a: 0, b: 0 });
  assert.deepEqual(pagosMinimos(propio.saldo), []);
  const ajeno = saldos(['a', 'b'], [{ importe: 895, pagador: 'a', participantes: ['b'] }]);
  assert.deepEqual(ajeno.saldo, { a: 895, b: -895 });
  assert.deepEqual(pagosMinimos(ajeno.saldo), [{ de: 'b', a: 'a', importe: 895 }]);
});

test('grupo sin gastos', () => {
  const r = saldos(['a', 'b'], []);
  assert.equal(r.total, 0);
  assert.deepEqual(r.saldo, { a: 0, b: 0 });
  assert.deepEqual(pagosMinimos(r.saldo), []);
});

test('los gastos eliminados no cuentan', () => {
  const r = saldos(['a', 'b'], [{ importe: 1000, pagador: 'a', participantes: ['a', 'b'], eliminado: true }]);
  assert.equal(r.total, 0);
  assert.deepEqual(r.saldo, { a: 0, b: 0 });
});

test('grupo de ejemplo: 6 personas y 36 gastos, la suma de saldos es cero al céntimo', () => {
  const g = grupoDemo();
  const ids = g.miembros.map((m) => m.id);
  const vivos = g.gastos.filter((x) => !x.eliminado);
  assert.equal(ids.length, 6);
  assert.equal(vivos.length, 36);
  const r = saldos(ids, g.gastos);
  assert.equal(r.total, vivos.reduce((a, x) => a + x.importe, 0));
  assert.equal(r.total, 256340);
  assert.equal(suma(r.saldo), 0);
  assert.equal(suma(r.pagado), r.total);
  assert.equal(suma(r.parte), r.total);
  const pagos = pagosMinimos(r.saldo, ids);
  const tras = { ...r.saldo };
  for (const p of pagos) {
    assert.ok(p.importe > 0);
    tras[p.de] += p.importe;
    tras[p.a] -= p.importe;
  }
  assert.ok(Object.values(tras).every((v) => v === 0), 'tras los pagos todos quedan en paz');
  assert.ok(pagos.length <= ids.length - 1);
  assert.equal(new Set(pagos.map(clavePago)).size, pagos.length);
});

test('dinero: formato es-ES y teclado', () => {
  assert.equal(formato(123456), '1.234,56 €');
  assert.equal(formato(-500), '5,00 €');
  assert.equal(formato(0), '0,00 €');
  assert.equal(formato(100000000), '1.000.000,00 €');
  assert.equal(conSigno(500), '+5,00 €');
  assert.equal(conSigno(-500), '−5,00 €');
  assert.equal(aCentimos('12'), 1200);
  assert.equal(aCentimos('12,5'), 1250);
  assert.equal(aCentimos('12,05'), 1205);
  assert.equal(aCentimos('0,'), 0);
  assert.equal(aCentimos(''), 0);
  assert.equal(aCentimos('12,345'), 0);
  assert.equal(aCentimos('abc'), 0);
  assert.equal(aTeclado(1250), '12,50');
  assert.equal(aTeclado(1200), '12');
  assert.equal(aCentimos(aTeclado(8635)), 8635);
});

test('revisión: antes y después de un importe nuevo, de sacar a alguien y de las dos cosas', () => {
  const gasto = (revision) => ({ importe: 6000, participantes: ['a', 'b', 'c'], revision });
  assert.deepEqual(propuesta(gasto({ importe: 4500 })), { hay: true, importe: [6000, 4500], personas: [3, 3], fuera: null, fijos: [null, null], sinFijos: false, parte: [2000, 1500] });
  assert.deepEqual(propuesta(gasto({ quitar: 'c' })), { hay: true, importe: [6000, 6000], personas: [3, 2], fuera: 'c', fijos: [null, null], sinFijos: false, parte: [2000, 3000] });
  assert.deepEqual(propuesta(gasto({ importe: 5000, quitar: 'b' })), { hay: true, importe: [6000, 5000], personas: [3, 2], fuera: 'b', fijos: [null, null], sinFijos: false, parte: [2000, 2500] });
  assert.equal(propuesta(gasto({ quitar: 'z' })).hay, false); // no está en el reparto
  assert.equal(propuesta(gasto({ importe: 6000 })).hay, false); // mismo importe
  assert.equal(propuesta({ importe: 1000, participantes: ['a'], revision: { quitar: 'a' } }).hay, false); // nunca queda sin nadie
});

test('el importe que se escribe lleva el punto de los miles', () => {
  assert.equal(conMiles('12'), '12');
  assert.equal(conMiles('1234'), '1.234');
  assert.equal(conMiles('1234,'), '1.234,');
  assert.equal(conMiles('1234567,5'), '1.234.567,5');
  assert.equal(conMiles(''), '');
});

test('edición en revisión: solo sale lo que cambia, con quién entra y quién sale del reparto', () => {
  const antes = { concepto: 'Cena', importe: 6000, pagador: 'a', participantes: ['a', 'b', 'c'], fijos: null, categoria: 'rest' };
  assert.equal(comparaEdicion(antes, { ...antes }).hay, false);
  assert.equal(comparaEdicion(antes, { ...antes, participantes: ['c', 'b', 'a'] }).hay, false); // mismo reparto en otro orden
  const c = comparaEdicion(antes, { ...antes, importe: 4500, pagador: 'b', participantes: ['a', 'b', 'd'] });
  assert.deepEqual(c.importe, [6000, 4500]);
  assert.deepEqual(c.pagador, ['a', 'b']);
  assert.deepEqual(c.personas, { cuantas: [3, 3], sale: ['c'], entra: ['d'] });
  assert.deepEqual(c.parte, [2000, 1500]);
  assert.equal(c.concepto, null);
  assert.equal(c.hay, true);
  const fijos = comparaEdicion(antes, { ...antes, fijos: { a: 3000 } });
  assert.deepEqual(fijos.reparto, [null, { a: 3000 }]);
  assert.deepEqual(fijos.parte, [2000, 1500]);
  assert.deepEqual(comparaEdicion(antes, { ...antes, categoria: 'otros' }).categoria, ['rest', 'otros']);
});
