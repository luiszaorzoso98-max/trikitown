// Categorías de gasto y reglas de palabras clave.
// Es el respaldo de docs/SPEC.md sección 4, regla 6: lo que se usa sin conexión o si la IA falla.
// Mientras no exista la función de servidor (fase 5), toda la categoría "IA automática" sale de aquí.

/** id → nombre, variable de color e icono de trazo (camino SVG en rejilla de 24). */
export const CATS = {
  aloj: { n: 'Alojamiento', c: '--acc', d: 'M4 11l8-7 8 7v9H4z' },
  rest: { n: 'Restaurantes', c: '--av-2', d: 'M7 3v18M5 3v5a2 2 0 004 0V3M17 3c-2 2-2 6 0 8v10' },
  sup: { n: 'Súper y desayunos', c: '--av-7', d: 'M6 8h12l-1 12H7zM9 8a3 3 0 016 0' },
  taxi: { n: 'Taxis y traslados', c: '--av-3', d: 'M5 15l1.5-5h11L19 15M4 15h16v4H4zM7 19v2M17 19v2' },
  visit: { n: 'Visitas', c: '--av-4', d: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z' },
  noche: { n: 'Salir de noche', c: '--av-6', d: 'M6 4h12l-6 8zM12 12v8M8 20h8' },
  otros: { n: 'Otros', c: '--mut', d: 'M5 12h.01M12 12h.01M19 12h.01' },
};

const REGLAS = [
  ['aloj', /apart|hotel|airbnb|hostal|casa rural|alojamiento|alquiler|albergue|camping/],
  ['rest', /cena|comida|restaurante|pizza|almuerzo|tapas|burger|hamburg|sushi|kebab|menu|marisq|bocadillo/],
  ['sup', /super|mercado|desayuno|compra|cafe|panader|fruter|mercadona|carrefour|lidl|dia\b/],
  ['taxi', /taxi|uber|cabify|bolt|metro|tren|tranv|bus|vuelo|avion|parking|gasolina|peaje|ferry|billete|traslado/],
  ['visit', /entrada|museo|tour|visita|excursi|guia|palacio|catedral|monumento/],
  ['noche', /copa|fiesta|bar\b|discoteca|concierto|cerveza|cana|vino|coctel|pub\b/],
];

const sinTildes = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Categoría según palabras clave del concepto; si nada encaja, "otros". */
export function categoriaPorReglas(concepto) {
  const t = sinTildes(concepto);
  return REGLAS.find(([, re]) => re.test(t))?.[0] ?? 'otros';
}
