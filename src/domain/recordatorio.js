// Mensaje para recordar una deuda por WhatsApp (SPEC 3.5). Cálculo puro: sin red ni interfaz.
// Cada vez sale una frase distinta, con gracia, y siempre con quién cobra, el importe y el grupo.
import { formato } from './dinero.js?v=0.7.20';

/** Huecos: {deudor} quien debe, {cobra} quien envía el recordatorio, {importe} y {grupo}. */
export const FRASES = [
  '{deudor}, {cobra} te recuerda que la vida está muy cara 💸 y que le debes {importe} de «{grupo}». Sin prisa. Bueno, un poco de prisa.',
  '{deudor}, {cobra} te recuerda que la comida está muy cara 🍝 y que tu parte de «{grupo}» son {importe}.',
  '📢 Aviso oficial de TrikiTown: {cobra} sigue esperando sus {importe} de «{grupo}». La cena no se pagó sola, {deudor}.',
  '{deudor}, {cobra} dice que la amistad no tiene precio, pero «{grupo}» sí: {importe}.',
  '{cobra} ha consultado a los astros 🔮 y dicen que hoy es buen día para pagarle {importe} de «{grupo}», {deudor}.',
  'Última hora 🗞️: {importe} de «{grupo}» siguen sin llegar a la cuenta de {cobra}. Se busca a {deudor}.',
  '{deudor}, los {importe} de «{grupo}» echan de menos volver a casa 🏠. Firmado: {cobra}.',
  'Hola, {deudor}: {cobra} no quiere dar la lata, pero «{grupo}» sigue ahí: {importe}. Un abrazo y un bizum 🤝',
];

/**
 * El mensaje ya escrito.
 * @param {{ deudor: string, cobra: string, importe: number, grupo: string, enlace: string }} d importe en céntimos
 * @param {number} i qué frase (se da la vuelta si se pasa)
 */
export function recordatorio({ deudor, cobra, importe, grupo, enlace }, i) {
  const n = FRASES.length;
  const frase = FRASES[((Math.trunc(i) % n) + n) % n];
  const huecos = { deudor, cobra, importe: formato(importe), grupo };
  const texto = frase.replace(/\{(deudor|cobra|importe|grupo)\}/g, (_, k) => huecos[k]);
  return `${texto}\n\nLo tienes en TrikiTown: ${enlace}`;
}

/**
 * Una frase al azar distinta de la anterior, para que dos recordatorios seguidos no se repitan.
 * @param {number | null} anterior
 * @param {() => number} [azar]
 */
export function otraFrase(anterior, azar = Math.random) {
  const n = FRASES.length;
  if (anterior == null) return Math.floor(azar() * n) % n;
  return (anterior + 1 + (Math.floor(azar() * (n - 1)) % (n - 1))) % n;
}
