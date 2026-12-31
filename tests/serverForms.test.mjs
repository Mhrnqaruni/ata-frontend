// No forgotten field hides again (Phase 1.73 S1.2): every place where the pages send something is held against the
// server's forms. A form that refuses unknown fields answered 422 to "add students from a file" for five weeks, and a
// form that drops them lost the rubric maker's typed text, with no test or log saying a word.
//
// A fault says what's wrong: cure the page or the server. A send the code can't show is checked by hand once and listed
// in serverForms.unread.json, with where its fields come from; that list only gets shorter.
// Area: platform
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderForms } from '../scripts/maps/forms.mjs';
import { compare } from '../scripts/sends/compare.mjs';
import { readSends } from '../scripts/sends/find.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));

test('what the pages send fits what the server takes', () => {
  const report = compare(readSends(ROOT), readJson('docs/maps/FORMS.json'));
  const listed = readJson('tests/serverForms.unread.json');
  assert.deepEqual(report.faults, [], `\n${report.faults.join('\n')}\n`);
  const fresh = [...report.unread].filter(([key]) => !listed[key]).map(([key, why]) => `${key} :: ${why}`);
  assert.deepEqual(
    fresh,
    [],
    "the code can't show what these send: write them so it can, or check them by hand and list them"
  );
  const gone = Object.keys(listed).filter((key) => !report.unread.has(key));
  assert.deepEqual(gone, [], 'these can be read now: take them off serverForms.unread.json');
  // 315 when this was written. Far fewer means the reader has stopped seeing sends, not that they're gone.
  assert.ok(report.matched >= 250, `only ${report.matched} sends were found`);
});

// The pages of a small app: one service, one button, and a server form that refuses what it doesn't know.
function smallApp(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mst-sends-'));
  for (const [file, lines] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), lines.join('\n'));
  }
  return root;
}

const ROWS = {
  paths: {
    '/api/imports/{id}': {
      put: { requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Rows' } } } } },
    },
  },
  components: {
    schemas: {
      Rows: {
        additionalProperties: false,
        properties: { rows: { type: 'array', items: {} }, mode: { type: 'string' } },
        required: ['rows', 'mode'],
      },
    },
  },
};

test('a field a caller adds is named, and so is a required one nobody sends', (t) => {
  const root = smallApp({
    'src/services/api.js': ["import axios from 'axios';", 'export default axios.create({});'],
    'src/services/imports.js': [
      "import api from './api';",
      'export const imports = { save: (id, body) => api.put(`/api/imports/${id}`, body) };',
    ],
    'src/Page.jsx': [
      "import { imports } from './services/imports';",
      'export default function Page({ id, space }) {',
      '  const send = () => imports.save(id, { rows: [], ...(space ? { workspace_id: space } : {}) });',
      '  return <button onClick={send} />;',
      '}',
    ],
  });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const { faults } = compare(readSends(root), JSON.parse(renderForms(ROWS)));
  assert.equal(faults.length, 2);
  assert.match(faults.join('\n'), /never sends mode, which is required/);
  assert.match(faults.join('\n'), /sends workspace_id, which the server refuses/);
});
