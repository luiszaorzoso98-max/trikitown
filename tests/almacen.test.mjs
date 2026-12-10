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

test('editar deja el gasto en revisión con el gasto de antes; aprobar lo deja así y no lo aprueba quien editó', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  const x = g.gastos.find((y) => !y.revision && !y.eliminado && !y.fijos);
  const antes = { concepto: x.concepto, importe: x.importe, pagador: x.pagador, participantes: [...x.participantes], fijos: x.fijos ?? null, categoria: x.categoria };
  A.guardaGasto(gid, { ...antes });
  A.guardaGasto(gid, { ...antes }, x.id);
  assert.equal(x.revision, null, 'guardar sin cambios no es una edición');
  A.guardaGasto(gid, { ...antes, importe: antes.importe + 500 }, x.id);
  assert.deepEqual(x.revision, { tipo: 'edicion', autor: 'tu', antes });
  assert.equal(A.cuentas(g).vivos.find((y) => y.id === x.id).importe, antes.importe + 500, 'cuenta ya con el importe nuevo');
  A.guardaGasto(gid, { ...antes, importe: antes.importe + 900 }, x.id);
  assert.deepEqual(x.revision.antes, antes, 'al volver a editar se compara con el de antes de la primera edición');
  assert.equal(A.apruebaEdicion(gid, x.id), false, 'quien editó no la aprueba');
  g.yo = 'ana';
  assert.equal(A.apruebaEdicion(gid, x.id), true);
  assert.equal(x.revision, null);
  assert.equal(x.importe, antes.importe + 900);
  assert.equal(g.historial.at(-1).tipo, 'edicion-aprobada');
});

test('volver a como estaba recupera el gasto de antes; si la edición lo deja igual, no hay revisión', () => {
  A.borraTodo();
  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  const x = g.gastos.find((y) => y.concepto === 'Almuerzo en el palacio');
  assert.equal(x.revision.autor, 'marcos');
  const antes = x.revision.antes;
  assert.equal(A.deshaceEdicion(gid, x.id), true);
  assert.deepEqual([x.importe, x.participantes, x.revision], [antes.importe, antes.participantes, null]);
  const h = g.historial.at(-1);
  assert.deepEqual([h.tipo, h.antes, h.despues, h.vuelta], ['edicion', 9600, antes.importe, true]);
  assert.equal(suma(A.cuentas(g).saldo), 0);

  const copas = g.gastos.find((y) => y.concepto === 'Cervezas en la azotea');
  A.guardaGasto(gid, { ...copas.revision.antes }, copas.id); // la dejo como estaba
  assert.equal(copas.revision, null);
});

test('un grupo de una persona no pone nada en revisión; las peticiones antiguas se siguen resolviendo', () => {
  A.borraTodo();
  const solo = A.creaGrupo({ nombre: 'Solo', yo: 'Luis', otros: [] });
  const g1 = A.grupo(solo);
  const x = A.guardaGasto(solo, { concepto: 'Pan', importe: 300, pagador: g1.yo, participantes: [g1.yo], categoria: 'ia' });
  A.guardaGasto(solo, { concepto: 'Pan', importe: 400, pagador: g1.yo, participantes: [g1.yo], categoria: 'ia' }, x.id);
  assert.equal(x.revision, null);

  const gid = A.cargaDemo();
  const g = A.grupo(gid);
  const y = g.gastos.find((z) => !z.revision && !z.eliminado && z.participantes.includes('lucia') && z.participantes.length > 1);
  y.revision = { autor: 'ana', mensaje: 'Lucía no vino', quitar: 'lucia', importe: null };
  assert.equal(A.aceptaCambio(gid, y.id), true);
  assert.equal(y.participantes.includes('lucia'), false);
  assert.equal(y.revision, null);
  y.revision = { autor: 'ana', mensaje: 'Mirad el ticket', quitar: null, importe: null };
  A.cierraRevision(gid, y.id);
  assert.equal(y.revision, null);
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

test('foto del ticket: añadirla pone el gasto en revisión y quitarla lo devuelve a como era', () => {
  A.borraTodo();
  const gid = A.creaGrupo({ nombre: 'Piso', yo: 'Luis', otros: ['Carla'] });
  const g = A.grupo(gid);
  const ids = g.miembros.map((m) => m.id);
  const datos = { concepto: 'Súper', importe: 2000, pagador: ids[0], participantes: ids, categoria: 'ia' };
  const x = A.guardaGasto(gid, { ...datos, ticket: null });
  assert.ok(!('ticket' in x), 'sin foto no se guarda el campo');
  const ruta = `${gid}/00000001-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
  A.guardaGasto(gid, { ...datos, ticket: ruta }, x.id);
  assert.equal(x.ticket, ruta);
  assert.equal(x.revision?.tipo, 'edicion');
  assert.ok(!('ticket' in x.revision.antes));
  A.guardaGasto(gid, { ...datos, ticket: null }, x.id);
  assert.ok(!('ticket' in x));
  assert.equal(x.revision, null, 'vuelve a ser como era');
});
