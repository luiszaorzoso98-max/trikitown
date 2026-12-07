// Prueba de humo de la fase 0. Ejecutar con: node --test web/tests
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const lee = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8');

test('tokens: el color de marca es el azul violáceo', () => {
  assert.match(lee('src/styles/tokens.css'), /--acc:\s*#8C9EFF/);
});

test('index: carga tokens antes que los estilos base y lleva el logotipo en dos partes', () => {
  const html = lee('index.html');
  assert.ok(html.indexOf('src/styles/tokens.css') < html.indexOf('src/styles/base.css'));
  assert.match(html, /Triki<span>Town<\/span>/);
});

test('index: todo lo que enlaza existe', () => {
  const html = lee('index.html');
  const rutas = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]);
  assert.ok(rutas.length > 0);
  for (const ruta of rutas) assert.ok(existsSync(new URL(ruta, raiz)), `falta ${ruta}`);
});

test('manifiesto: iconos presentes', () => {
  const manifiesto = JSON.parse(lee('manifest.webmanifest'));
  for (const icono of manifiesto.icons) assert.ok(existsSync(new URL(icono.src, raiz)), `falta ${icono.src}`);
});
