// Grupo de ejemplo: un viaje a la India entre seis amigos, con importes en céntimos.
// Sirve para enseñar la app (?demo=1) y como caso de prueba de los cálculos. Está pensado para que
// se vea todo: reparto entre algunos, un gasto de una sola persona, importes a mano, dos ediciones en
// revisión (una cambia el importe, otra el importe y quién entra), un gasto editado y revisado, uno eliminado, un pago ya marcado,
// las siete categorías y un día sin gastos en mitad del viaje.
import { saldos, pagosMinimos, clavePago } from '../domain/saldos.js?v=0.7.22';

const TODOS = ['tu', 'ana', 'marcos', 'lucia', 'dani', 'paula'];
const menos = (...fuera) => TODOS.filter((id) => !fuera.includes(id));
/** Edición pendiente de revisar (SPEC 3.6): quién la hizo y cómo era el gasto antes. */
const enRevision = (autor, concepto, importe, pagador, participantes = TODOS) => ({ tipo: 'edicion', autor, antes: { concepto, importe, pagador, participantes: [...participantes], fijos: null, categoria: 'ia' } });

// [concepto, céntimos, pagador, participantes (null = todos), día de noviembre, extras]
const GASTOS = [
  ['Visados (3 fotos de Dani)', 15000, 'paula', null, 5],
  ['Seguro «por si la vaca»', 9600, 'paula', null, 5],
  ['Taxi: nos cobró el triple', 1800, 'tu', null, 6],
  ['Hotel con mono incluido', 21000, 'ana', null, 6],
  ['Cena «no spicy» (picaba)', 3120, 'marcos', null, 6],
  ['SIM sin cobertura', 1400, 'dani', ['dani'], 6],
  ['Traslado: 9 en un tuk-tuk', 450, 'lucia', null, 7],
  ['Entradas Fuerte Rojo', 4200, 'lucia', null, 7],
  ['Desayuno: 14 chais', 560, 'tu', null, 7],
  ['Comida callejera valiente', 1850, 'marcos', menos('paula'), 7],
  ['Farmacia: mucho Fortasec', 2340, 'paula', ['tu', 'marcos', 'dani'], 7],
  ['Tren nocturno con sorpresa', 5400, 'dani', null, 8],
  ['Entradas Taj Mahal', 7800, 'lucia', null, 8],
  ['Guía que lo sabía todo', 2000, 'ana', null, 8],
  ['Fotos estilo Lady Di', 1500, 'paula', ['paula', 'lucia', 'ana'], 8],
  ['Propina por los zapatos', 300, 'tu', null, 8],
  ['Bus con Bollywood a tope', 3600, 'marcos', null, 9],
  ['Hotel con pavos reales', 39000, 'ana', null, 9],
  ['Excursión en jeep', 4800, 'lucia', menos('dani'), 9],
  ['Cena con marionetas', 5400, 'dani', null, 9],
  ['Cervezas en la azotea', 2880, 'dani', null, 9, { editado: true, revision: enRevision('dani', 'Cervezas en la azotea', 2400, 'dani') }], // faltaba una ronda
  // El día 10 no hay gastos: día de recuperación.
  ['Yoga a las 6 de la mañana', 1800, 'paula', ['paula', 'ana', 'tu'], 11],
  ['Alfombra «auténtica»', 12000, 'marcos', ['marcos'], 11],
  ['Sastre: trajes en 24 h', 13500, 'tu', ['tu', 'dani', 'marcos'], 11, { fijos: { dani: 7500 } }], // Dani se hizo dos
  ['Almuerzo en el palacio', 9600, 'ana', null, 11, { editado: true, revision: enRevision('marcos', 'Almuerzo en el palacio', 10600, 'ana', menos('paula')) }], // Paula también comió
  ['Encantador de serpientes', 500, 'dani', null, 11],
  ['Vuelo interno (rezamos)', 42000, 'tu', null, 12],
  ['Tour en barca, Ganges', 3000, 'lucia', null, 12],
  ['Hostal junto al Ganges', 14400, 'marcos', null, 12],
  ['Súper: papel higiénico', 640, 'marcos', null, 12, { editado: true }],
  ['Fiesta Holi improvisada', 1500, 'dani', null, 13],
  ['Tintorería post-Holi', 2700, 'tu', null, 13],
  ['Cena: 11 curris y 23 naan', 8700, 'tu', null, 13],
  ['Copas de despedida', 3300, 'marcos', null, 13],
  ['Taxi con visita al primo', 2200, 'lucia', null, 14],
  ['Maleta extra: la alfombra', 6500, 'ana', ['marcos'], 14],
  ['Peaje a una vaca sagrada', 200, 'dani', null, 7, { eliminado: true }],
];

// [autor, tipo, concepto del gasto, antes, después, día, hora]
const HISTORIAL = [
  ['ana', 'alta', 'Maleta extra: la alfombra', null, 6500, 14, '11:42'],
  ['lucia', 'alta', 'Taxi con visita al primo', null, 2200, 14, '09:05'],
  ['marcos', 'edicion', 'Almuerzo en el palacio', 10600, 9600, 13, '10:30'],
  ['ana', 'edicion-aprobada', 'Súper: papel higiénico', null, null, 12, '22:10'],
  ['marcos', 'edicion', 'Súper: papel higiénico', 460, 640, 12, '21:05'],
  ['tu', 'alta', 'Vuelo interno (rezamos)', null, 42000, 12, '08:15'],
  ['tu', 'alta', 'Sastre: trajes en 24 h', null, 13500, 11, '19:20'],
  ['dani', 'edicion', 'Cervezas en la azotea', 2400, 2880, 10, '11:20'],
  ['dani', 'alta', 'Cervezas en la azotea', null, 2880, 9, '23:40'],
  ['lucia', 'alta', 'Entradas Taj Mahal', null, 7800, 8, '06:10'],
  ['dani', 'borrado', 'Peaje a una vaca sagrada', null, 200, 7, '18:12'],
  ['paula', 'alta', 'Farmacia: mucho Fortasec', null, 2340, 7, '16:48'],
  ['dani', 'miembro', null, null, null, 5, '20:10'],
  ['paula', 'miembro', null, null, null, 5, '19:48'],
  ['tu', 'grupo', null, null, 3, 5, '19:30'],
];

const dia = (d) => `2026-11-${String(d).padStart(2, '0')}`;

/** Devuelve una copia nueva del grupo de ejemplo. */
export function grupoDemo() {
  const gastos = GASTOS.map(([concepto, importe, pagador, participantes, d, extra], i) => ({
    id: `demo-g${i + 1}`,
    concepto,
    importe,
    pagador,
    participantes: [...(participantes ?? TODOS)],
    categoria: 'ia',
    fecha: dia(d),
    creado: `${dia(d)}T12:00:${String(i).padStart(2, '0')}`,
    editado: false,
    eliminado: false,
    revision: null,
    ...extra,
  }));
  const idDe = (concepto) => gastos.find((g) => g.concepto === concepto)?.id ?? null;
  const historial = HISTORIAL.map(([autor, tipo, concepto, antes, despues, d, hora]) => ({
    autor,
    tipo,
    gasto: concepto ? idDe(concepto) : null,
    concepto,
    antes,
    despues,
    hora: `${dia(d)}T${hora}:00`,
  }));
  // Un pago ya marcado entre dos personas que no son quien mira, para que se vea el avance.
  const s = saldos(TODOS, gastos);
  const hecho = pagosMinimos(s.saldo, s.orden).find((p) => p.de !== 'tu' && p.a !== 'tu');
  if (hecho) historial.unshift({ autor: hecho.a, tipo: 'pago', gasto: null, concepto: null, antes: null, despues: hecho.importe, pago: { de: hecho.de, a: hecho.a }, hora: `${dia(14)}T20:31:00` });
  return {
    id: 'demo-india',
    nombre: 'India · 10 días',
    codigo: 'india-7KQ2',
    moneda: 'EUR',
    creado: '2026-11-05T19:30:00',
    creador: 'tu',
    yo: 'tu',
    miembros: [
      { id: 'tu', nombre: 'Luis', color: 1 },
      { id: 'ana', nombre: 'Ana', color: 2, avatar: '🦚' },
      { id: 'marcos', nombre: 'Marcos', color: 3, avatar: '🐘' },
      { id: 'lucia', nombre: 'Lucía', color: 4, avatar: '🧘' },
      { id: 'dani', nombre: 'Dani', color: 5, avatar: '🌶️' },
      { id: 'paula', nombre: 'Paula', color: 6, avatar: '🐒' },
    ],
    gastos,
    pagados: hecho ? [clavePago(hecho)] : [],
    historial: historial.map((h, i) => ({ id: `demo-h${i + 1}`, ...h })),
  };
}
