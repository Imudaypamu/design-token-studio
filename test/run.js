'use strict';
const fs = require('fs');
const path = require('path');
const { test, run, assert } = require('./harness');
const { extract, analyze, contrastMatrix, exportTokens, normColor, deltaE, contrast, hueGroup } = require('../lib/tokens');
const dir = path.join(__dirname, '..', 'samples');
const files = fs.readdirSync(dir).map((f) => ({ file: f, ...extract(fs.readFileSync(path.join(dir, f), 'utf8'), f) }));
const a = analyze(files);

test('colour normalisation', () => {
  assert.strictEqual(normColor('#FFF'), '#ffffff');
  assert.strictEqual(normColor('rgb(37, 99, 235)'), '#2563eb');
  assert.strictEqual(normColor('rgba(0,0,0,0.5)'), '#00000080');
  assert.strictEqual(normColor('hsl(0, 100%, 50%)'), '#ff0000');
  assert.strictEqual(normColor('white'), '#ffffff');
  assert.strictEqual(normColor('nope'), null);
  assert.ok(deltaE('#2563eb', '#2463ea') < 1);
  assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 0.01);
  assert.strictEqual(hueGroup('#2563eb'), 'Blue');
  assert.strictEqual(hueGroup('#6b7280'), 'Gray');
});

test('extraction across CSS, SCSS and HTML', () => {
  const blue = a.colors.find((c) => c.value === '#2563eb');
  assert.ok(blue.count >= 4, 'css var + css literal + scss var + tailwind'); assert.strictEqual(blue.token, '--brand-primary');
  assert.ok(a.colors.find((c) => c.value === '#0f172a'), 'inline style colour');
  assert.ok(a.vars.find((v) => v.name === '$brand'));
  assert.deepStrictEqual(a.fonts.map((f) => f.value).sort(), ['Inter', 'Poppins', 'Roboto Mono']);
  assert.ok(a.sizes.find((s) => s.value === '40px'), '2.5rem -> 40px');
  assert.ok(a.weights.find((w) => w.value === '700' && w.count === 2), 'bold -> 700');
  assert.ok(a.spacing.find((s) => s.value === '15px'));
  assert.ok(a.radii.find((r) => r.value === '999px'));
});

test('near-duplicates, insights and unused variables', () => {
  const pairs = a.near.map((n) => [n.a, n.b].sort().join('|'));
  assert.ok(pairs.includes(['#2463ea', '#2563eb'].sort().join('|')));
  assert.ok(pairs.includes(['#6b7280', '#6b7281'].sort().join('|')));
  const t = a.insights.map((i) => i.title).join('\n');
  assert.ok(/near-duplicate/.test(t)); assert.ok(/off the 4px grid/.test(t)); assert.ok(/unused CSS variable/.test(t));
  assert.ok(a.vars.find((v) => v.name === '--legacy-accent').used === 0);
});

test('contrast matrix and exports', () => {
  const m = contrastMatrix(a.colors, 6);
  assert.strictEqual(m.values.length, m.colors.length);
  assert.strictEqual(m.values[0][0], 1);
  const css = exportTokens(a, 'css'); assert.ok(css.startsWith(':root {') && css.includes('--brand-primary: #2563eb;'));
  const json = JSON.parse(exportTokens(a, 'json')); assert.strictEqual(json['brand-primary'].$type, 'color');
  assert.ok(exportTokens(a, 'tailwind').includes('module.exports'));
  assert.ok(exportTokens(a, 'scss').includes('$space-1:'));
});

run();
