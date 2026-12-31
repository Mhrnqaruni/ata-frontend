// What a rubric is made for (Phase 1.72): typed words and the library's chapters never reached the server, because the page
// had names of its own for them (QA, 28 December 2026).
// Area: ai_tools
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NOTHING, chosen, sourceOf } from '../src/components/tools/rubricSource.js';

const typed = { assignment_text: 'An essay on the water cycle', assignment_file: null, assignment_library: NOTHING };
const chapters = [{ path: 'GCSE/Biology/1.md' }, { path: 'GCSE/Biology/2.md' }];

// app/modules/ai_tools in the backend: services/tools.py reads these two names, for all three tools
test('one source at a time, under the names that the server reads', () => {
  assert.deepEqual(sourceOf(typed), { source_text: 'An essay on the water cycle' });
  const picked = { ...typed, assignment_library: { ...NOTHING, selected_chapters: chapters } };
  assert.deepEqual(sourceOf(picked), { selected_chapter_paths: ['GCSE/Biology/1.md', 'GCSE/Biology/2.md'] });
  assert.deepEqual(sourceOf({ ...picked, assignment_file: {} }), {}); // the file goes along by itself
});

test('the pages of all three tools send these names', async () => {
  const page = (name) => readFile(new URL(`../src/pages/tools/${name}.jsx`, import.meta.url), 'utf8');
  for (const name of ['QuestionGenerator', 'SlideGenerator'])
    assert.match(await page(name), /source_text: formState\.source_text,\s+selected_chapter_paths: formState\./);
  assert.match(await page('RubricGenerator'), /\.\.\.sourceOf\(formState\),/);
});

test('another choice in the library opens every choice below it, and leaving the library forgets its chapters', () => {
  const all = { selected_level: 'GCSE', selected_year: 'Year 10', selected_subject: 'Biology', selected_book: 'Cells' };
  const full = { ...all, selected_chapters: chapters };
  assert.deepEqual(chosen(full, 'selected_subject', 'Physics'), {
    ...NOTHING,
    selected_level: 'GCSE',
    selected_year: 'Year 10',
    selected_subject: 'Physics',
  });
  assert.deepEqual(chosen(full, 'selected_chapters', []), { ...all, selected_chapters: [] });
  assert.deepEqual(chosen(full, 'selected_level', null), NOTHING); // what the other two tabs do
});
