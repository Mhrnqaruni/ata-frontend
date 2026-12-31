// The Assessments grid as one list (Phase 1.64, T-C3; Phase 1.73, W2): drafts among the assessments by date, through the
// page's filters, drafts counting against the empty state, and the papers that are still on the way from this tab.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRAFT, draftPath, gridItems, hasWork, withoutCards, withPapers } from '../src/areas/assessments/draftList.js';
import { shortly } from '../src/areas/assessments/readingState.js';
import { quickWords } from '../src/components/assessments/quickStages.js';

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

// Phase 1.73, W2.
test('a draft that is only named, or read just now, stands where its last change belongs (trap 1)', () => {
  const named = draft('d3', null, null, { state: 'named', questions: 0, changedAt: '2026-12-10T12:00:01+00:00' });
  const again = { ...drafts[1], changedAt: '2026-12-12T08:00:00+00:00', state: 'reading' };
  assert.deepEqual(ids(gridItems(jobs, [named, again])), ['d1', 'd3', 'j2', 'j1']);
});

test('a draft opens at the reading that runs for it now', () => {
  assert.equal(draftPath({ id: 'd1', openId: 'r2' }), '/assessments/new?analysisId=r2');
  assert.equal(draftPath({ id: 'd1' }), '/assessments/new?analysisId=d1', 'an older server names none');
});

test('a paper on its way from this tab: its draft says so, and one without a draft has a card of its own', () => {
  const named = draft('d3', null, null, { state: 'named', openId: 'd3' });
  const paper = (id, more) => ({ id, name: 'Forest', at: '2026-12-31T02:00:00.000Z', ...more });
  const [first, own] = withPapers([named], [paper('r1', { draftId: 'd3' }), paper('r2')]);
  assert.deepEqual([first.id, first.state, draftPath(first)], ['d3', 'sending', '/assessments/new?analysisId=d3']);
  assert.deepEqual([own.id, own.assessmentName, own.state, own.onlyHere], ['r2', 'Forest', 'sending', true]);
  assert.equal(gridItems(jobs, [own])[0].id, 'r2', 'the newest first');
  // Once the server lists the reading, its word counts; and a marking that is tried again is no draft.
  const listed = [{ ...named, id: 'r1', openId: 'r1', state: 'waiting' }];
  assert.deepEqual(withPapers(listed, [paper('r1', { draftId: 'd3' }), paper('r9', { retry: true })]), listed);
  const read = [{ ...named, state: 'reading', openId: 'r1' }]; // a draft with questions, read again
  assert.deepEqual(withPapers(read, [paper('r1', { draftId: 'd3' })]), read);
});

test('"Create your first assessment" only when every list has answered and is empty (trap 7)', () => {
  const [none, coming, broken] = [{ data: [] }, { data: undefined }, { data: undefined, error: new Error('offline') }];
  assert.equal(withoutCards([none, none, none]), 'first');
  for (const lists of [
    [coming, none, none],
    [none, coming, none],
    [none, none, coming],
  ])
    assert.equal(withoutCards(lists), 'loading');
  assert.equal(withoutCards([none, broken, coming]), '', 'its notice says so');
  assert.equal(withoutCards([none, none, { data: [{ id: 'q1' }] }]), '', 'a Quick assessment stands above');
});

test("Home's one line about a draft says what is happening, and a Quick assessment never its raw step", () => {
  assert.equal(shortly({ state: 'named', questions: 0 }), 'Draft');
  assert.equal(shortly({ questions: 5 }), 'Draft', 'an older server: read');
  assert.equal(shortly({ state: 'reading', questions: 0 }), 'Draft, reading the paper');
  assert.equal(shortly({ state: 'reading', questions: 5 }), 'Draft, reading the paper again');
  assert.equal(shortly({ state: 'failed', questions: 0 }), 'Draft, the paper couldn’t be read');
  const says = (status, stage, result) => quickWords({ status, stage, result });
  assert.equal(says('queued', 'queued'), 'Waiting its turn');
  assert.equal(says('running', 'grouping'), 'Reading the papers');
  assert.equal(says('running', 'checking_coverage'), 'Reading the questions');
  assert.equal(says('running', 'writing_marking_scheme'), 'Writing the model answers');
  assert.equal(says('running', 'a_step_of_tomorrow'), 'Preparing your assessment');
  assert.equal(says('needs_input', 'needs_input', { kind: 'question_paper_needed' }), 'Needs the question paper');
  assert.equal(says('needs_input', 'needs_input', { kind: 'groups' }), 'Needs a quick check');
  assert.equal(says('interrupted', 'interrupted'), 'Preparation was interrupted');
});
