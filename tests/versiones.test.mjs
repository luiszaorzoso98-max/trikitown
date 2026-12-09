// Cada importación entre módulos lleva la misma versión que index.html. Si una no la lleva,
// el móvil puede juntar un fichero nuevo con otro viejo de la caché y la app no arranca (0.7.13).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const raiz = new URL('..', import.meta.url).pathname;
const version = readFileSync(join(raiz, 'index.html'), 'utf8').match(/app\.js\?v=([\d.]+)/)[1];

function* ficheros(dir) {
  for (const f of readdirSync(dir)) {
    const ruta = join(dir, f);
    if (statSync(ruta).isDirectory()) yield* ficheros(ruta);
    else if (f.endsWith('.js')) yield ruta;
  }
}

test('todas las importaciones llevan la versión de index.html', () => {
  const mal = [];
  for (const ruta of ficheros(join(raiz, 'src'))) {
    for (const [, spec] of readFileSync(ruta, 'utf8').matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
      if (!spec.endsWith(`.js?v=${version}`)) mal.push(`${ruta.slice(raiz.length)}: ${spec}`);
    }
  }
  assert.deepEqual(mal, []);
});

test('Ajustes enseña la misma versión', () => {
  assert.match(readFileSync(join(raiz, 'src/features/ajustes/ajustes.js'), 'utf8'), new RegExp(`VERSION = '${version}'`));
});
