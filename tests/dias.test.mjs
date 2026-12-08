// Gasto por día: la serie de la línea de Gráficas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { serieDias } from '../src/domain/dias.js';

const g = (fecha, importe) => ({ fecha, importe });

test('sin gastos no hay serie', () => {
  assert.deepEqual(serieDias([]), { dias: [], mayor: 0, pico: -1 });
});

test('suma los gastos del mismo día y ordena por fecha', () => {
  const s = serieDias([g('2026-11-13', 500), g('2026-11-12', 1000), g('2026-11-13', 250)]);
  assert.deepEqual(s.dias, [{ fecha: '2026-11-12', total: 1000 }, { fecha: '2026-11-13', total: 750 }]);
  assert.equal(s.mayor, 1000);
  assert.equal(s.pico, 0);
});

test('los días sin gasto valen cero, también al cambiar de mes y de año', () => {
  const s = serieDias([g('2026-12-30', 100), g('2027-01-02', 300)]);
  assert.deepEqual(s.dias.map((d) => d.fecha), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(s.dias.map((d) => d.total), [100, 0, 0, 300]);
  assert.equal(s.pico, 3);
});

test('febrero bisiesto', () => {
  const s = serieDias([g('2028-02-28', 1), g('2028-03-01', 1)]);
  assert.deepEqual(s.dias.map((d) => d.fecha), ['2028-02-28', '2028-02-29', '2028-03-01']);
});

test('con muchos días se queda con los últimos', () => {
  const s = serieDias([g('2026-01-01', 900), g('2026-06-30', 200)], 60);
  assert.equal(s.dias.length, 60);
  assert.equal(s.dias.at(-1).fecha, '2026-06-30');
  assert.equal(s.dias[0].fecha, '2026-05-02');
  assert.equal(s.mayor, 200);
  assert.equal(s.pico, 59);
});

test('un solo día', () => {
  const s = serieDias([g('2026-11-12', 4200)]);
  assert.deepEqual(s, { dias: [{ fecha: '2026-11-12', total: 4200 }], mayor: 4200, pico: 0 });
});

test('el pico es el primer día que alcanza el máximo', () => {
  assert.equal(serieDias([g('2026-11-12', 5), g('2026-11-13', 9), g('2026-11-14', 9)]).pico, 1);
});
