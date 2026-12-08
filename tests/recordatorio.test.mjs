// Pruebas del mensaje de recordatorio por WhatsApp (SPEC 3.5): node --test web/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRASES, recordatorio, otraFrase } from '../src/domain/recordatorio.js';

const datos = { deudor: 'Leo', cobra: 'Ana', importe: 1250, grupo: 'Lisboa', enlace: 'https://ejemplo.test/?g=ABC' };

test('cada frase lleva quién debe, quién cobra, el importe en céntimos bien escrito, el grupo y el enlace', () => {
  for (let i = 0; i < FRASES.length; i++) {
    const t = recordatorio(datos, i);
    for (const trozo of ['Leo', 'Ana', '12,50 €', '«Lisboa»', 'https://ejemplo.test/?g=ABC']) assert.ok(t.includes(trozo), `frase ${i}: falta ${trozo}`);
    assert.ok(!/[{}]/.test(t), `frase ${i}: queda un hueco sin rellenar`);
  }
});

test('el índice da la vuelta y no se rompe con negativos', () => {
  assert.equal(recordatorio(datos, FRASES.length), recordatorio(datos, 0));
  assert.equal(recordatorio(datos, -1), recordatorio(datos, FRASES.length - 1));
});

test('dos recordatorios seguidos nunca repiten frase', () => {
  for (let anterior = 0; anterior < FRASES.length; anterior++) {
    for (const r of [0, 0.3, 0.6, 0.999]) {
      const i = otraFrase(anterior, () => r);
      assert.notEqual(i, anterior);
      assert.ok(i >= 0 && i < FRASES.length);
    }
  }
  assert.ok(otraFrase(null, () => 0.999) < FRASES.length);
});
