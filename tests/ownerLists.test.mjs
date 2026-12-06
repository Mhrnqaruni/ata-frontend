// The owner's lists keep their filters and their place in the address (Phase 1.53, S6.2 and S6.3; SOT-9): paging by
// cursor with Previous needing no stored state, filters that send a list back to page 1, and the API's query.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterQuery,
  hasFilters,
  nextPage,
  pagerFor,
  pagesBefore,
  previousPage,
  rangeWords,
  readFilters,
  readPaging,
  withChanges,
} from '../src/areas/owner/billing/listState.js';

const params = (text) => new URLSearchParams(text);

test("Next puts the server's cursor in the address, and keeps the cursors before it", () => {
  const one = nextPage(params('q=sam'), 'c1');
  assert.equal(one.toString(), 'q=sam&cursor=c1');
  const two = nextPage(one, 'c2');
  assert.deepEqual(readPaging(two), { cursor: 'c2', back: ['c1'] });
  const three = nextPage(two, 'c3');
  assert.deepEqual(readPaging(three), { cursor: 'c3', back: ['c1', 'c2'] });
  assert.equal(three.get('q'), 'sam');
});

test('Previous walks back through the same pages, and page 1 stays page 1', () => {
  let at = params('plan=teacher_pro');
  for (const cursor of ['c1', 'c2', 'c3']) at = nextPage(at, cursor);
  at = previousPage(at);
  assert.deepEqual(readPaging(at), { cursor: 'c2', back: ['c1'] });
  at = previousPage(at);
  assert.deepEqual(readPaging(at), { cursor: 'c1', back: [] });
  at = previousPage(at);
  assert.deepEqual(readPaging(at), { cursor: '', back: [] });
  assert.equal(at.get('plan'), 'teacher_pro');
  assert.equal(previousPage(at).toString(), 'plan=teacher_pro');
});

test('the pages before this one are counted from the address', () => {
  assert.equal(pagesBefore(params('')), 0);
  assert.equal(pagesBefore(params('cursor=c1')), 1);
  assert.equal(pagesBefore(params('cursor=c3&back=c1&back=c2')), 3);
});

test('a changed filter goes back to page 1, and an empty one is cleared', () => {
  const at = nextPage(nextPage(params('q=sam&status=trial'), 'c1'), 'c2');
  const changed = withChanges(at, { plan: 'teacher_pro' });
  assert.equal(changed.get('plan'), 'teacher_pro');
  assert.equal(changed.get('q'), 'sam');
  assert.equal(changed.has('cursor'), false);
  assert.equal(changed.has('back'), false);
  const cleared = withChanges(changed, { q: '', status: null, trial: false, over: true });
  assert.equal(cleared.toString(), 'plan=teacher_pro&over=1');
});

test('the footer says which rows these are, with the total when the server gives it', () => {
  assert.equal(rangeWords(params(''), 50, 10000), '1–50 of 10,000');
  assert.equal(rangeWords(params('cursor=c2&back=c1'), 50, 10000), '101–150 of 10,000');
  assert.equal(rangeWords(params('cursor=c9&back=c1&back=c2'), 7, 157), '151–157 of 157');
  assert.equal(rangeWords(params('cursor=c1'), 50, undefined), '51–100');
  assert.equal(rangeWords(params(''), 0, 0), '');
});

test('the filters in the address become the API query', () => {
  const at = params('q=sam&plan=teacher_pro&status=trial&trial=1&over=1&cursor=c2&back=c1');
  const filters = readFilters(at);
  assert.deepEqual(filters, { q: 'sam', plan: 'teacher_pro', status: 'trial', trial: true, over: true });
  assert.deepEqual(filterQuery(filters, at), {
    q: 'sam',
    plan: 'teacher_pro',
    status: 'trial',
    trial_ending_days: 7,
    over_pct: 80,
    cursor: 'c2',
  });
  const none = readFilters(params(''));
  assert.equal(hasFilters(none), false);
  assert.equal(hasFilters(readFilters(params('over=1'))), true);
  assert.deepEqual(filterQuery(none, params('')), {
    q: '',
    plan: '',
    status: '',
    trial_ending_days: undefined,
    over_pct: undefined,
    cursor: '',
  });
});

test('the table footer has a Previous only after page 1 and a Next only while the server has more', () => {
  const moves = [];
  const set = (next) => moves.push(next.toString());
  const first = pagerFor(params('q=a'), { items: new Array(50).fill(1), next_cursor: 'c1', total: 120 }, set);
  assert.equal(first.hasPrevious, false);
  assert.equal(first.hasNext, true);
  assert.equal(first.range, '1–50 of 120');
  first.onNext();
  const last = pagerFor(
    params('q=a&cursor=c2&back=c1'),
    { items: new Array(20).fill(1), next_cursor: null, total: 120 },
    set
  );
  assert.equal(last.hasNext, false);
  assert.equal(last.hasPrevious, true);
  last.onPrevious();
  assert.deepEqual(moves, ['q=a&cursor=c1', 'q=a&cursor=c1']);
});
