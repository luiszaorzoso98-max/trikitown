// Piezas base de la interfaz: texto seguro, iconos, avatares y las palabras del saldo.

/** Escapa texto escrito por personas antes de meterlo en HTML. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Icono de trazo (grosor 2, esquinas redondeadas) a partir de un camino SVG en rejilla de 24. */
export const icono = (d) => `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;

export const I = {
  atras: 'M15 5l-7 7 7 7',
  mas: 'M12 5v14M5 12h14',
  abajo: 'M6 9l6 6 6-6',
  gastos: 'M4 6h16M4 12h16M4 18h16',
  saldos: 'M4 8h14l-3-3M20 16H6l3 3',
  graficas: 'M5 20V10M12 20V4M19 20v-7',
  actividad: 'M12 4a8 8 0 100 16 8 8 0 000-16M12 8v4l3 2',
  invitar: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6',
  persona: 'M12 12a4 4 0 100-8 4 4 0 000 8M5 20c1-4 13-4 14 0',
  borrar: 'M21 6H9l-6 6 6 6h12zM12 9.5l5 5M17 9.5l-5 5',
  quitar: 'M7 7l10 10M17 7L7 17',
  editar: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  hecho: 'M5 12.5l4.5 4.5L19 7.5',
  mensaje: 'M4 5h16v11H10l-5 4v-4H4z',
  sol: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
  luna: 'M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z',
  opciones: 'M6.5 12a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM13.5 12a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM20.5 12a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z',
  archivar: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  camara: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7',
  clip: 'M20.5 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.6-8.6a3.3 3.3 0 014.7 4.7l-8.6 8.6a1.7 1.7 0 01-2.4-2.4l7.9-7.9',
  chispa: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  etiqueta: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  campana: 'M18 16v-5a6 6 0 10-12 0v5l-2 2h16zM10 21h4',
  ajustes: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z',
};

/** Avatar: círculo con el avatar elegido o, si no hay, la inicial, sobre el color fijo del miembro. Tamaños 28, 32, 36 (por defecto), 40, 44 y 64. */
export const avatar = (m, tam = 36) =>
  `<span class="av av-${tam}${m.avatar ? ' em' : ''}" style="--c:var(--av-${m.color})" aria-hidden="true">${esc(m.avatar || (m.nombre[0] ?? '?').toUpperCase())}</span>`;

/** Clase de color según el signo. El signo (+ o −) va siempre escrito además del color. */
export const cls = (c) => (c > 0 ? 'pos' : c < 0 ? 'neg' : '');

/** "1 gasto", "3 gastos" */
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
