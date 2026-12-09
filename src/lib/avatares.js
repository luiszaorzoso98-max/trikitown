// Catálogo de avatares por categorías. Son emojis del sistema: no pesan, no tienen licencia
// y cada móvil los dibuja con su propio estilo.
import { esc } from '../ui/html.js?v=0.7.15';

/** id → nombre de la categoría y sus avatares. */
export const AVATARES = {
  animales: { n: 'Animales', l: ['🦊', '🐼', '🐨', '🦁', '🐯', '🐸', '🐵', '🐧', '🦉', '🐙', '🦄', '🐶', '🐱', '🐰', '🐻', '🦋', '🐢', '🐬'] },
  comida: { n: 'Comida', l: ['🍕', '🍔', '🌮', '🍣', '🥑', '🍩', '🍉', '🍓', '🥐', '🧀', '🍜', '🥘', '🍦', '☕', '🍪', '🌶️', '🍋', '🥨'] },
  deporte: { n: 'Deporte', l: ['⚽', '🏀', '🎾', '🏐', '🏓', '🚴', '🏄', '⛷️', '🏊', '🧗', '🥊', '⛳', '🛹', '🏃', '🤸', '🏋️', '🎳', '🏆'] },
  viajes: { n: 'Viajes', l: ['✈️', '🚗', '🚲', '⛵', '🏕️', '🏝️', '🗺️', '🧳', '🚀', '🚂', '🏔️', '🌋', '🗽', '🎡', '⛺', '🛵', '🚁', '🧭'] },
  naturaleza: { n: 'Naturaleza', l: ['🌵', '🌴', '🌻', '🌈', '🌙', '⭐', '🔥', '🌊', '❄️', '🍀', '🍄', '🌸', '☀️', '⚡', '🌲', '🪐', '🌍', '🍁'] },
  ocio: { n: 'Música y ocio', l: ['🎸', '🎧', '🎹', '🥁', '🎤', '🎮', '🎲', '🎨', '📷', '🎬', '📚', '🧩', '🎯', '🪩', '🎺', '🎻', '♟️', '🎭'] },
  caras: { n: 'Caras', l: ['😎', '🤠', '🥳', '🤓', '😇', '🤩', '😴', '🤖', '👻', '👽', '🤡', '🥸', '😺', '🙃', '🫠', '😏', '🤗', '🧐'] },
  fantasia: { n: 'Fantasía', l: ['🐉', '🧙', '🧛', '🧜', '🧚', '🦸', '🥷', '👑', '💎', '🔮', '🗝️', '⚔️', '🛸', '🪄', '🧞', '🦖', '🏰', '🎩'] },
};

/** Categoría en la que está un avatar, o la primera. */
export const categoriaDe = (avatar) => Object.keys(AVATARES).find((id) => AVATARES[id].l.includes(avatar)) ?? 'animales';

/**
 * Selector: carril de categorías y rejilla de avatares.
 * @param {{ avatar: string|null, cat: string }} AV lo elegido y la categoría a la vista
 */
export function selectorAvatar(AV) {
  const cat = AVATARES[AV.cat] ? AV.cat : 'animales';
  return `<div class="col"><div class="carril">${Object.entries(AVATARES).map(([id, c]) => `<button class="chip ${id === cat ? 'on' : ''}" data-a="av-cat" data-v="${id}" aria-pressed="${id === cat}">${c.n}</button>`).join('')}</div>
    <div class="avs" role="listbox" aria-label="Avatares de ${esc(AVATARES[cat].n)}">${AVATARES[cat].l.map((e) => `<button class="${e === AV.avatar ? 'on' : ''}" data-a="av-elige" data-v="${e}" role="option" aria-selected="${e === AV.avatar}">${e}</button>`).join('')}</div>
    ${AV.avatar ? '<button class="enlace" data-a="av-elige" data-v="">Quitar avatar y usar mi inicial</button>' : ''}</div>`;
}
