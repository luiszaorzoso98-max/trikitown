// Grupo de ejemplo: el viaje a Lisboa del prototipo, con importes en céntimos.
// Sirve para enseñar la app (?demo=1) y como caso de prueba de los cálculos.

const TODOS = ['tu', 'ana', 'marcos', 'lucia', 'dani', 'paula', 'inigo'];
const menos = (...fuera) => TODOS.filter((id) => !fuera.includes(id));

// [concepto, céntimos, pagador, participantes (null = todos), día de noviembre, extras]
const GASTOS = [
  ['Vuelos Madrid - Lisboa (ida y vuelta)', 74200, 'ana', null, 12],
  ['Seguro de viaje', 3850, 'paula', null, 12],
  ['Taxi aeropuerto', 3500, 'tu', ['tu', 'ana', 'marcos', 'lucia'], 13],
  ['Uber aeropuerto, segundo coche', 2840, 'inigo', ['dani', 'paula', 'inigo'], 13],
  ['Apartamento Alfama, 4 noches', 98000, 'ana', null, 13],
  ['Supermercado Pingo Doce', 8635, 'marcos', null, 13, { editado: true }],
  ['Cena Bairro Alto', 21460, 'tu', null, 13],
  ['Desayuno pastéis de Belém', 3150, 'lucia', null, 14],
  ['Entradas Torre de Belém', 8400, 'lucia', null, 14],
  ['Tranvía 28, billetes', 2100, 'paula', null, 14],
  ['Comida Time Out Market', 16380, 'marcos', null, 14],
  ['Tour en tuk-tuk por Alfama y Graça', 12000, 'inigo', menos('marcos'), 14],
  ['Cena marisquería', 29870, 'ana', null, 14],
  ['Copas', 7250, 'dani', null, 14, { revision: { autor: 'lucia', mensaje: 'Yo no bebí. ¿Lo repartimos entre 6?', quitar: 'lucia' } }],
  ['Tren a Sintra', 4550, 'tu', null, 15],
  ['Entradas Palacio da Pena', 14000, 'lucia', null, 15],
  ['Almuerzo en Sintra', 11820, 'paula', null, 15],
  ['Café y pasteles', 1980, 'tu', ['tu', 'ana', 'paula'], 15],
  ['Supermercado, desayunos', 4215, 'marcos', null, 15],
  ['Cena de despedida con fado en directo', 35600, 'inigo', null, 15, { revision: { autor: 'marcos', mensaje: 'Creo que el total eran 346 €, ¿puedes mirar el ticket?', quitar: null } }],
  ['Parking aeropuerto Madrid', 6400, 'marcos', ['marcos', 'dani', 'inigo'], 16],
  ['Taxi vuelta', 3260, 'dani', ['dani', 'paula', 'inigo', 'lucia'], 16],
  ['Farmacia', 895, 'lucia', ['lucia'], 16],
  ['Parking centro', 1200, 'ana', null, 14, { eliminado: true }],
];

// [autor, tipo, concepto del gasto, antes, después, día, hora]
const HISTORIAL = [
  ['marcos', 'revision', 'Cena de despedida con fado en directo', null, null, 16, '09:12'],
  ['lucia', 'alta', 'Farmacia', null, 895, 16, '08:40'],
  ['dani', 'alta', 'Taxi vuelta', null, 3260, 16, '07:55'],
  ['inigo', 'alta', 'Cena de despedida con fado en directo', null, 35600, 15, '23:58'],
  ['paula', 'edicion', 'Almuerzo en Sintra', 11220, 11820, 15, '16:02'],
  ['lucia', 'revision', 'Copas', null, null, 15, '11:20'],
  ['dani', 'alta', 'Copas', null, 7250, 14, '23:40'],
  ['ana', 'borrado', 'Parking centro', null, 1200, 14, '10:12'],
  ['marcos', 'edicion', 'Supermercado Pingo Doce', 8935, 8635, 13, '21:05'],
  ['inigo', 'miembro', null, null, null, 12, '20:10'],
  ['paula', 'miembro', null, null, null, 12, '19:48'],
  ['tu', 'grupo', null, null, 4, 12, '19:30'],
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
  return {
    id: 'demo-lisboa',
    nombre: 'Lisboa · finde',
    codigo: 'lisboa-7KQ2',
    moneda: 'EUR',
    creado: '2026-11-12T19:30:00',
    creador: 'tu',
    yo: 'tu',
    miembros: [
      { id: 'tu', nombre: 'Luis', color: 1 },
      { id: 'ana', nombre: 'Ana', color: 2 },
      { id: 'marcos', nombre: 'Marcos', color: 3 },
      { id: 'lucia', nombre: 'Lucía', color: 4 },
      { id: 'dani', nombre: 'Dani', color: 5 },
      { id: 'paula', nombre: 'Paula', color: 6 },
      { id: 'inigo', nombre: 'Íñigo', color: 7 },
    ],
    gastos,
    pagados: [],
    historial: HISTORIAL.map(([autor, tipo, concepto, antes, despues, d, hora], i) => ({
      id: `demo-h${i + 1}`,
      autor,
      tipo,
      gasto: concepto ? idDe(concepto) : null,
      concepto,
      antes,
      despues,
      hora: `${dia(d)}T${hora}:00`,
    })),
  };
}
