// Pruebas del almacén de datos, las categorías por reglas y las fechas. Ejecutar con: node --test web/tests
import test from 'node:test';
import assert from 'node:assert/strict';

// Un localStorage de mentira antes de cargar el almacén.
const caja = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k) => caja.get(k) ?? null, setItem: (k, v) => caja.set(k, String(v)), removeItem: (k) => caja.delete(k) },
});

const A = await import('../src/lib/almacen.js');
const { categoriaPorReglas, CATS } = await import('../src/lib/categorias.js');
const { diaLargo, diaCorto, rango, momento, hoy } = await import('../src/lib/fechas.js');

const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test('grupo nuevo: quien lo crea es miembro, creador y autor de la primera entrada', () => {
  A.borraTodo();
  const gid = A.creaGrupo({ nombre: 'Piso', yo: 'Luis', otros: ['Carla', 'Nacho'] });
  const g = A.grupo(gid);
  assert.equal(g.miembros.length, 3);
  assert.equal(g.yo, g.creador);
  assert.equal(A.quien(g, g.yo), 'Tú');
  assert.match(g.codigo, /^[A-Z2-9]{12}$/);
  assert.deepEqual(g.historial.map((h) => h.tipo), ['grupo']);
  assert.equal(A.porCodigo(g.codigo).id, gid);
  assert.ok(JSON.parse(caja.get('trikitown-v1')).grupos.length === 1, 'se guarda en el dispositivo');
});

test('gasto: alta, edición con valor anterior y nuevo, borrado lógico y restauración', () => {
  A.borraTodo();
  const gid = A.creaGrupo({ nombre: 'Piso', yo: 'Luis', otros: ['Carla'] });
  const g = A.grupo(gid);
  const ids = g.miembros.map((m) => m.id);
  const x = A.guardaGasto(gid, { concepto: 'Cena', importe: 3001, pagador: ids[0], participantes: ids, categoria: 'ia' });
  assert.equal(x.fecha, hoy());
  assert.equal(A.catDe(x), 'rest');
  let k = A.cuentas(g);
  assert.deepEqual([k.saldo[ids[0]], k.saldo[ids[1]]], [1500, -1500]);
  assert.equal(suma(k.saldo), 0);

  A.guardaGasto(gid, { concepto: 'Cena', importe: 4000, pagador: ids[0], participantes: ids, categoria: 'noche' }, x.id);
  assert.equal(g.gastos.length, 1);
  assert.equal(x.editado, true);
  assert.equal(A.catDe(x), 'noche', 'la categoría elegida a mano se respeta');
  const edicion = g.historial.at(-1);
  assert.deepEqual([edicion.tipo, edicion.antes, edicion.despues], ['edicion', 3001, 4000]);

  A.eliminaGasto(gid, x.id);
  assert.equal(g.gastos.length, 1, 'el gasto eliminado se conserva');
  assert.equal(A.cuentas(g).total, 0);
  A.restauraGasto(gid, x.id);
  assert.equal(A.cuentas(g).total, 4000);
  assert.deepEqual(g.historial.map((h) => h.tipo), ['grupo', 'alta', 'edicion', 'borrado', 'restauracion']);
  assert.ok(g.historial.every((h) => h.autor === g.yo && h.hora));
});

test('pagos: se marcan, y al cambiar un gasto solo siguen marcados los que no han cambiado', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  g.pagados.length = 0; // el ejemplo trae un pago ya marcado
  const pagos = A.cuentas(g).pagos;
  assert.ok(pagos.length > 1);
  assert.equal(A.alternaPago(gid, pagos[0].clave), true);
  assert.equal(A.cuentas(g).pagos[0].hecho, true);
  assert.equal(A.alternaPago(gid, pagos[0].clave), false);
  for (const p of pagos) A.alternaPago(gid, p.clave);
  A.guardaGasto(gid, { concepto: 'Peaje', importe: 700, pagador: 'tu', participantes: ['tu', 'ana'], categoria: 'ia' });
  const tras = A.cuentas(g);
  assert.ok(tras.pagos.some((p) => !p.hecho), 'los pagos que cambian vuelven a estar pendientes');
  assert.ok(g.pagados.every((c) => tras.pagos.some((p) => p.clave === c)));
});

test('revisión: el gasto sigue contando hasta resolverse; aceptar el cambio saca a la persona del reparto', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  const copas = g.gastos.find((x) => x.concepto === 'Cervezas en la azotea');
  const antes = A.cuentas(g).saldo.lucia;
  assert.equal(copas.revision.quitar, 'lucia');
  A.aceptaCambio(gid, copas.id);
  assert.equal(copas.revision, null);
  assert.equal(copas.participantes.includes('lucia'), false);
  assert.equal(copas.participantes.length, 5);
  const despues = A.cuentas(g);
  assert.ok(despues.saldo.lucia > antes);
  assert.equal(suma(despues.saldo), 0);

  const cena = g.gastos.find((x) => x.revision);
  A.cierraRevision(gid, cena.id);
  assert.equal(cena.revision, null);
  A.pideRevision(gid, cena.id, { mensaje: 'Mirad el ticket' });
  assert.deepEqual(cena.revision, { autor: 'tu', mensaje: 'Mirad el ticket', quitar: null, importe: null });
});

test('revisión con otro importe: quien la pide no la puede aceptar; otra persona sí, y queda en el historial', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  const x = g.gastos.find((y) => !y.revision && !y.eliminado);
  const antes = x.importe;
  A.pideRevision(gid, x.id, { mensaje: 'Eran menos', importe: antes - 500 });
  assert.equal(A.aceptaCambio(gid, x.id), false); // la pedí yo
  assert.equal(x.importe, antes);
  g.yo = 'ana'; // otra persona del grupo
  assert.equal(A.aceptaCambio(gid, x.id), true);
  assert.equal(x.importe, antes - 500);
  assert.equal(x.revision, null);
  const h = g.historial.at(-1);
  assert.deepEqual([h.tipo, h.antes, h.despues], ['cambio-aceptado', antes, antes - 500]);
  assert.equal(suma(A.cuentas(g).saldo), 0);
});

test('pagos: marcar y desmarcar quedan en el historial con quién paga a quién', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  g.pagados.length = 0; // el ejemplo trae un pago ya marcado
  const p = A.cuentas(g).pagos[0];
  assert.equal(A.alternaPago(gid, p.clave), true);
  assert.deepEqual([g.historial.at(-1).tipo, g.historial.at(-1).despues, g.historial.at(-1).pago], ['pago', p.importe, { de: p.de, a: p.a }]);
  assert.equal(A.alternaPago(gid, p.clave), false);
  assert.equal(g.historial.at(-1).tipo, 'pago-quitado');
  assert.equal(A.alternaPago(gid, 'no>existe:1'), false);
});

test('entrar por enlace: elegir un nombre de la lista o añadirse; el nombre repetido se avisa', () => {
  A.borraTodo();
  const gid = A.cargaDemo({ invitado: true });
  const g = A.grupo(gid);
  assert.equal(g.yo, null);
  assert.deepEqual(A.unirse(gid, { nombre: ' ana ' }), { error: 'repetido' });
  const { id } = A.unirse(gid, { nombre: 'Sergio' });
  assert.equal(g.miembros.length, 7);
  assert.equal(g.yo, id);
  assert.equal(g.historial.at(-1).tipo, 'miembro');
  A.unirse(gid, { id: 'ana' });
  assert.equal(g.yo, 'ana');
});

test('deshacer: se vuelve al estado anterior exacto', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const foto = A.instantanea();
  A.eliminaGasto(gid, A.grupo(gid).gastos[0].id);
  assert.notEqual(A.instantanea(), foto);
  A.restaura(foto);
  assert.equal(A.instantanea(), foto);
});

test('solo el creador cambia el enlace', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  const viejo = g.codigo;
  assert.equal(A.regeneraEnlace(gid), true);
  assert.notEqual(g.codigo, viejo);
  A.unirse(gid, { id: 'ana' });
  assert.equal(A.regeneraEnlace(gid), false);
});

test('categorías por palabras clave, con y sin tildes; lo que no encaja va a Otros', () => {
  assert.equal(categoriaPorReglas('Apartamento Alfama, 4 noches'), 'aloj');
  assert.equal(categoriaPorReglas('Cena marisquería'), 'rest');
  assert.equal(categoriaPorReglas('Café y pasteles'), 'sup');
  assert.equal(categoriaPorReglas('Tranvía 28, billetes'), 'taxi');
  assert.equal(categoriaPorReglas('Entradas Palacio da Pena'), 'visit');
  assert.equal(categoriaPorReglas('Copas'), 'noche');
  assert.equal(categoriaPorReglas('Farmacia'), 'otros');
  assert.equal(categoriaPorReglas(''), 'otros');
  assert.ok(Object.keys(CATS).length <= 8, 'como mucho 7 categorías más Otros');
});

test('fechas en español', () => {
  assert.equal(diaLargo('2026-11-12'), 'Jueves 12 nov');
  assert.equal(diaCorto('2026-11-14'), 'Sáb 14');
  assert.equal(rango('2026-11-12', '2026-11-16'), '12 - 16 nov');
  assert.equal(rango('2026-11-30', '2026-12-02'), '30 nov - 2 dic');
  assert.equal(rango('2026-11-12', '2026-11-12'), '12 nov');
  assert.equal(momento('2026-11-16T09:12:00', new Date('2026-11-20T10:00:00').getTime()), 'Lun 16 nov · 09:12');
  assert.equal(momento(new Date().toISOString()), 'Ahora mismo');
});
