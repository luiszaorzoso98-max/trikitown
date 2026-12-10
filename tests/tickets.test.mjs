// Pruebas de las fotos de tickets (SPEC 3.3 y 3.4): node --test web/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import { ticketValido, medidaReducida, sobrantes, rutasEnUso, rutaNueva, esRuta } from '../src/domain/tickets.js';
import { limpiaGrupo } from '../src/domain/limpieza.js';
import { comparaEdicion } from '../src/domain/saldos.js';

const G = '11111111-2222-4333-8444-555555555555';
const OTRO = '99999999-2222-4333-8444-555555555555';
const R = (n) => `${G}/${String(n).padStart(8, '0')}-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
const DIA = 86_400_000;
const AHORA = Date.parse('2026-12-10T12:00:00Z');
const hace = (dias) => new Date(AHORA - dias * DIA).toISOString();

test('solo vale una ruta de la carpeta del propio grupo o una foto local en JPEG', () => {
  assert.equal(ticketValido(R(1), G), R(1));
  assert.equal(ticketValido(R(1).replace(G, OTRO), G), null, 'foto de otro grupo');
  assert.equal(ticketValido('https://ejemplo.com/a.jpg', G), null);
  assert.equal(ticketValido(`${G}/../x.jpg`, G), null);
  assert.equal(ticketValido('data:image/jpeg;base64,/9j/4AAQ==', G), 'data:image/jpeg;base64,/9j/4AAQ==');
  assert.equal(ticketValido('data:image/svg+xml;base64,PHN2Zz4=', G), null, 'nada de SVG');
  assert.equal(ticketValido('data:image/jpeg;base64,' + 'A'.repeat(400_000), G), null, 'demasiado grande para ir dentro del grupo');
  assert.equal(ticketValido(42, G), null);
  assert.ok(esRuta(rutaNueva(G, '00000001-aaaa-4aaa-8aaa-aaaaaaaaaaaa')));
});

test('la foto se reduce por el lado mayor y nunca se agranda', () => {
  assert.deepEqual(medidaReducida(4032, 3024, 1600), { ancho: 1600, alto: 1200 });
  assert.deepEqual(medidaReducida(3024, 4032, 1600), { ancho: 1200, alto: 1600 });
  assert.deepEqual(medidaReducida(800, 600, 1600), { ancho: 800, alto: 600 });
});

test('sobran las fotos sin gasto de hace más de un día y las de gastos eliminados hace 30 días', () => {
  const g = {
    id: G,
    gastos: [
      { id: 'a', ticket: R(1) },
      { id: 'b', ticket: R(2), revision: { tipo: 'edicion', antes: { ticket: R(3) } } },
      { id: 'c', ticket: R(4), eliminado: true },
      { id: 'd', ticket: R(5), eliminado: true },
      { id: 'e', ticket: 'data:image/jpeg;base64,AAAA' },
    ],
    historial: [{ gasto: 'c', tipo: 'borrado', hora: hace(5) }, { gasto: 'd', tipo: 'borrado', hora: hace(31) }],
  };
  assert.deepEqual([...rutasEnUso(g, AHORA)].sort(), [R(1), R(2), R(3), R(4)]);
  const nombre = (n) => R(n).split('/')[1];
  const archivos = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ name: nombre(n), created_at: hace(n === 7 ? 0.5 : 2) }));
  archivos.push({ name: 'raro.png', created_at: hace(9) });
  assert.deepEqual(sobrantes(g, archivos, AHORA), [R(5), R(6)], 'la 7 es de hace unas horas: puede ser de un gasto a medio apuntar');
});

test('la limpieza quita fotos que no son del grupo, también en la revisión, y no añade el campo', () => {
  const m = [{ id: 'ana', nombre: 'Ana' }];
  const gasto = (extra) => ({ id: 'x', concepto: 'Cena', importe: 100, pagador: 'ana', participantes: ['ana'], categoria: 'otros', ...extra });
  const g = limpiaGrupo({
    id: G,
    miembros: m,
    gastos: [
      gasto({ ticket: R(1) }),
      gasto({ id: 'y', ticket: 'javascript:alert(1)', revision: { tipo: 'edicion', autor: 'ana', antes: { pagador: 'ana', participantes: ['ana'], ticket: R(1).replace(G, OTRO) } } }),
      gasto({ id: 'z' }),
    ],
  });
  assert.equal(g.gastos[0].ticket, R(1));
  assert.equal(g.gastos[1].ticket, null);
  assert.equal(g.gastos[1].revision.antes.ticket, null);
  assert.ok(!('ticket' in g.gastos[2]));
});

test('poner, cambiar o quitar la foto es un cambio del gasto', () => {
  const base = { concepto: 'C', importe: 100, pagador: 'a', participantes: ['a'], fijos: null, categoria: 'otros' };
  assert.equal(comparaEdicion(base, { ...base, ticket: null }).hay, false, 'sin foto antes ni después');
  assert.deepEqual(comparaEdicion(base, { ...base, ticket: R(1) }).ticket, [null, R(1)]);
  assert.deepEqual(comparaEdicion({ ...base, ticket: R(1) }, { ...base, ticket: R(2) }).ticket, [R(1), R(2)]);
});
