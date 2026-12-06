// The initials on an organisation's tile (Phase 1.51, S4.2; design §2 and §9): the first letter or digit of each of
// the first two words that start with one, counted by grapheme, with the icon for a name that has none.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { contents: "export * from './src/areas/organizations/monogram.js';", resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const { initialsOf } = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

test("design's examples: two letters, Persian, a leading emoji skipped, and no letters at all", () => {
  assert.equal(initialsOf('Oak Primary School'), 'OP');
  assert.equal(initialsOf('مدرسه نور'), 'من');
  assert.equal(initialsOf('🌳 Oak School'), 'OS');
  assert.equal(initialsOf('🌳🌳'), '', 'no initials: the tile shows the apartment icon');
});

test('one word gives one letter, digits count, and the case is upper', () => {
  assert.equal(initialsOf('Oak'), 'O');
  assert.equal(initialsOf('oak primary'), 'OP');
  assert.equal(initialsOf('7th Grade Academy'), '7G');
  assert.equal(initialsOf('Maple Academy of Arts'), 'MA');
});

test('a word that starts with a symbol is skipped, and a letter with an accent stays whole', () => {
  assert.equal(initialsOf('(Oak) School'), 'S');
  assert.equal(initialsOf('— Oak — School'), 'OS');
  assert.equal(initialsOf('Émile Zola'), 'ÉZ');
  assert.equal(initialsOf('école normale'), 'ÉN', 'a letter and its accent are one character');
});

test('extra spaces, line breaks and nothing at all are fine', () => {
  assert.equal(initialsOf('  Oak \n\t Primary  '), 'OP');
  assert.equal(initialsOf(''), '');
  assert.equal(initialsOf('   '), '');
  assert.equal(initialsOf(null), '');
  assert.equal(initialsOf(undefined), '');
});
