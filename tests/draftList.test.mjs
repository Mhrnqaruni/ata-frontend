// The Assessments grid as one list (Phase 1.64, T-C3): drafts among the assessments by date, through the page's
// filters, and drafts counting against the empty state.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRAFT, gridItems, hasWork } from '../src/areas/assessments/draftList.js';

const job = (id, createdAt, extra = {}) => ({
  id,
  assessmentName: `Assessment ${id}`,
  className: 'Year 6 Maple',
  status: 'Completed',
  createdAt,
  ...extra,
});
const draft = (id, readAt, savedAt = null, extra = {}) => ({
  id,
  assessmentName: `Draft ${id}`,
  className: 'Year 5 Oak',
  questions: 5,
  totalMarks: 7,
  readAt,
  savedAt,
  ...extra,
});
// As the list sends them: assessments newest first, drafts by their last change.
const jobs = [job('j2', '2026-12-10T12:00:00+00:00'), job('j1', '2026-12-01T09:00:00+00:00', { status: 'Failed' })];
const drafts = [
  draft('d2', '2026-12-02T10:00:00+00:00', '2026-12-11T07:00:00+00:00'),
  draft('d1', '2026-11-20T08:00:00+00:00'),
];
const ids = (items) => items.map((item) => item.id);

test("one list by date: a draft's last save, else when it was read, among the assessments' created dates", () => {
  const items = gridItems(jobs, drafts);
  assert.deepEqual(ids(items), ['d2', 'j2', 'j1', 'd1'], 'd2 was read on 2 Dec but saved on 11 Dec');
  assert.equal(items[0].draft, true);
  assert.equal(items[1].draft, undefined);
  assert.equal(items[0].assessmentName, 'Draft d2');
  assert.deepEqual(ids(gridItems(jobs, [])), ['j2', 'j1'], 'without drafts, as today');
});

test('the Status filter: Draft shows only drafts, and any other status no draft', () => {
  assert.deepEqual(ids(gridItems(jobs, drafts, { status: DRAFT })), ['d2', 'd1']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { status: 'Failed' })), ['j1']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { status: 'Completed' })), ['j2']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { status: 'Queued' })), []);
});

test('a focused assessment hides the drafts', () => {
  assert.deepEqual(ids(gridItems(jobs, drafts, { focus: 'j1' })), ['j1']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { focus: 'd1' })), [], 'a draft is never the focus');
});

test("search matches a draft's name and class, as an assessment's (D35)", () => {
  assert.deepEqual(ids(gridItems(jobs, drafts, { search: ' DRAFT d2 ' })), ['d2']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { search: 'year 5' })), ['d2', 'd1']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { search: 'maple' })), ['j2', 'j1']);
  assert.deepEqual(ids(gridItems(jobs, drafts, { search: 'maple', status: DRAFT })), []);
  const noClass = draft('d3', '2026-12-03T10:00:00+00:00', null, { className: null });
  assert.deepEqual(ids(gridItems([], [noClass], { search: 'oak' })), [], 'a draft with no class has none to match');
  assert.deepEqual(ids(gridItems([], [noClass], { search: 'draft d3' })), ['d3']);
});

test('only drafts is not the empty state; nothing at all is', () => {
  assert.equal(hasWork([], drafts), true);
  assert.equal(hasWork(jobs, []), true);
  assert.equal(hasWork([], []), false);
});
