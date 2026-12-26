// Old iPhones and iPads (before iOS 16.4) refuse a pattern that looks behind, and the page stays empty (Phase 1.71):
// each one is made by utils/oldPhones.js, inside a function.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../src/', import.meta.url);
const files = readdirSync(root, { recursive: true })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /\.jsx?$/.test(file) && file !== 'utils/oldPhones.js');

test('no page makes a pattern that looks behind without a simpler one for old phones', () => {
  const alone = files.flatMap((file) =>
    readFileSync(new URL(file, root), 'utf8')
      .split('\n')
      .filter((line) => /\(\?<[=!]/.test(line) && !/^\s*\(\) => /.test(line))
      .map((line) => `${file}: ${line.trim()}`)
  );
  assert.ok(files.length > 300);
  assert.deepEqual(alone, []);
});
