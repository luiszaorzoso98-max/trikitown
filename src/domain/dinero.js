// Dinero. Todos los importes son céntimos enteros; aquí solo se convierten a texto y desde texto.

const ESPACIO = ' '; // espacio que no parte la línea entre la cifra y el símbolo

/** 123456 → "1.234,56 €". Siempre en positivo: el signo lo pone conSigno. */
export function formato(centimos) {
  const n = Math.abs(Math.round(centimos));
  const euros = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${euros},${String(n % 100).padStart(2, '0')}${ESPACIO}€`;
}

/** Con signo delante, para la ficha de persona: "+5,00 €", "−5,00 €", "0,00 €". */
export function conSigno(centimos) {
  return (centimos > 0 ? '+' : centimos < 0 ? '−' : '') + formato(centimos);
}

/** Texto del teclado ("12", "12,5", "12,50") → céntimos. Lo que no sea un importe vale 0. */
export function aCentimos(texto) {
  const m = /^(\d{1,7})(?:,(\d{0,2}))?$/.exec(String(texto ?? '').trim());
  if (!m) return 0;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

/** Céntimos → texto para volver a editar en el teclado: 1250 → "12,50", 1200 → "12". */
export function aTeclado(centimos) {
  const n = Math.abs(Math.round(centimos));
  const resto = n % 100;
  return String(Math.floor(n / 100)) + (resto ? ',' + String(resto).padStart(2, '0') : '');
}

/** Texto del teclado con el punto de los miles, para enseñarlo mientras se escribe: "1234,5" → "1.234,5". */
export function conMiles(texto) {
  const [ent, dec] = String(texto ?? '').split(',');
  return ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec === undefined ? '' : ',' + dec);
}
