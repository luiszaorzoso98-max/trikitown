// La web de TrikiTown se mudó el 14/12/2026 de luiszaorzoso98-max.github.io/trikitown a trikitown-app.github.io.
// Esta página manda a la misma pantalla en la dirección nueva. La primera vez pasa también la sesión y los
// datos de este dispositivo (que el navegador no comparte entre direcciones), para que nadie pierda sus grupos.
(() => {
  const NUEVA = 'https://trikitown-app.github.io/';
  const resto = location.pathname.replace(/^\/trikitown\/?/, '').replace(/^index\.html$/, '');
  let hash = location.hash;
  try {
    if (!hash && !localStorage.getItem('trikitown-traspasado')) {
      const datos = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k === 'trikitown-v1' || /^sb-[a-z0-9]+-auth-token$/.test(k)) datos[k] = localStorage.getItem(k);
      }
      const codifica = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      let valor = codifica(datos);
      // Si los datos del dispositivo son muy grandes, solo la sesión: los grupos vuelven del servidor.
      if (valor.length > 60000) { delete datos['trikitown-v1']; valor = codifica(datos); }
      if (Object.keys(datos).length) hash = '#traspaso=' + valor;
      localStorage.setItem('trikitown-traspasado', '1');
    }
  } catch { /* sin almacenamiento: se reenvía igual */ }
  location.replace(NUEVA + resto + location.search + hash);
})();
