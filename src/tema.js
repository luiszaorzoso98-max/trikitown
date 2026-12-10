// Pone el tema guardado antes de pintar la app, para que no se vea un destello del otro (SPEC 3.15).
// Script clásico y no módulo: corre en la cabecera, después de las hojas de estilo, antes de que se vea nada.
(() => {
  const raiz = document.documentElement;
  const movilOscuro = matchMedia('(prefers-color-scheme: dark)');
  const guardado = () => {
    try { return JSON.parse(localStorage.getItem('trikitown-v1'))?.ajustes?.tema ?? 'oscuro'; } catch { return 'oscuro'; }
  };
  /** @param {'oscuro'|'claro'|'auto'} [tema] */
  const aplica = (tema = guardado()) => {
    const claro = tema === 'claro' || (tema === 'auto' && !movilOscuro.matches);
    raiz.dataset.tema = claro ? 'claro' : 'oscuro';
    // La barra del navegador y los controles del sistema, con el fondo del tema.
    const fondo = getComputedStyle(raiz).getPropertyValue('--bg').trim();
    // Safari no repinta sus barras hasta la próxima carga; la app instalada no las tiene.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo);
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', claro ? 'light' : 'dark');
  };
  window.ponTema = aplica;
  movilOscuro.addEventListener('change', () => aplica()); // en Automático, sigue al móvil al momento
  aplica();
})();
