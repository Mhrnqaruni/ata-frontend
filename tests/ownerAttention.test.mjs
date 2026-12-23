// Overview answers "Is anything wrong?" first (Phase 1.62, design §3.19, C3): the list's top 5, and the tile's line.
// Phase 1.65 (S4.4, S6.1): the emails waiting lead the card, since the oldest one's date and time, and beside them the
// tile says "No problems" rather than "Nothing needs attention" (design.md §3.8, §5, QD).
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CLEAR,
  attentionFirst,
  emailsWaitingRow,
  systemWords,
} from '../src/areas/owner/pages/overviewAttention.js';

const problem = (n) => ({ task_kind: 'assessment', task_id: `t${n}` });
const year = new Date().getUTCFullYear();

test('something wrong: the latest 5 are listed first, and the tile keeps its words by kind', () => {
  const latest = [1, 2, 3, 4, 5, 6, 7].map(problem);
  const first = attentionFirst(latest, 7, '4 failed · 3 slow');
  assert.deepEqual(
    first.list.map((p) => p.task_id),
    ['t1', 't2', 't3', 't4', 't5']
  );
  assert.equal(first.context, '4 failed · 3 slow');
});

test('nothing wrong: no list, and the tile says "Nothing needs attention"', () => {
  assert.deepEqual(attentionFirst([], 0, ''), { list: [], context: 'Nothing needs attention' });
  assert.equal(attentionFirst(undefined, 0, null).context, ALL_CLEAR, 'a missing list is an empty one');
  assert.equal(attentionFirst([], 0, null, false).context, ALL_CLEAR, 'no emails row: as before');
});

test('emails waiting and no problems: the tile says "No problems", which agrees with the row above it', () => {
  assert.deepEqual(attentionFirst([], 0, null, true), { list: [], context: 'No problems' });
  // With problems in the range, the tile keeps its words by kind, row or not: it counts problems only.
  assert.equal(attentionFirst([problem(1)], 1, '1 failed', true).context, '1 failed');
});

// Phase 1.65 (S4.4, design.md §3.8, §5): emails that have waited over 2 minutes to leave lead the card.
test('emails waiting: "{n} emails waiting to send" since the date and time of the oldest (UTC), and no row without a count', () => {
  assert.deepEqual(emailsWaitingRow({ count: 3, oldest_at: `${year}-12-11T19:42:10Z` }), {
    words: '3 emails waiting to send',
    when: 'since 11 Dec, 19:42',
  });
  const one = emailsWaitingRow({ count: 1, oldest_at: `${year}-01-07T07:05:59+00:00` });
  assert.deepEqual([one.words, one.when], ['1 email waiting to send', 'since 7 Jan, 07:05']);
  // In UTC, like the rest of the owner panel; another year's date carries its year, as the problem rows' does.
  assert.equal(emailsWaitingRow({ count: 2, oldest_at: `${year}-12-11T23:30:00-02:00` }).when, 'since 12 Dec, 01:30');
  assert.equal(
    emailsWaitingRow({ count: 2, oldest_at: `${year - 1}-12-31T22:10:00Z` }).when,
    `since 31 Dec ${year - 1}, 22:10`
  );
  assert.equal(emailsWaitingRow({ count: 1200, oldest_at: null }).words, '1,200 emails waiting to send');
  assert.equal(emailsWaitingRow({ count: 1200, oldest_at: null }).when, '');
  for (const none of [null, undefined, {}, { count: 0, oldest_at: null }]) assert.equal(emailsWaitingRow(none), null);
});

// Phase 1.69 (SOT-2, design.md §3.3, §5): the tile names the open system problems first, so it can't say nothing needs
// attention while the system has a problem (the gap on 21 Dec). With none, its words are today's. Each number stays
// with its word and " · " never starts a line: no-break spaces (S2.2's page check, finding 2).
test('open system problems: the tile names them first, then the range words, and never says all clear', () => {
  assert.equal(attentionFirst([], 0, null, false, 1).context, '1\u00a0system problem');
  assert.equal(
    attentionFirst([problem(1), problem(2)], 2, '2\u00a0failed', false, 1).context,
    '1\u00a0system problem\u00a0· 2\u00a0failed'
  );
  assert.equal(attentionFirst([], 0, null, false, 2).context, '2\u00a0system problems');
  // Beside the emails row, the tile names them rather than saying "No problems".
  assert.equal(attentionFirst([], 0, null, true, 3).context, '3\u00a0system problems');
  assert.deepEqual(
    attentionFirst([1, 2, 3, 4, 5, 6].map(problem), 6, '6 failed', false, 1).list.map((p) => p.task_id),
    ['t1', 't2', 't3', 't4', 't5'],
    'the task list keeps its own top 5: the system rows come from the reply, not from this list'
  );
  assert.equal(systemWords(1200), '1,200\u00a0system problems');
  for (const none of [0, undefined]) assert.equal(systemWords(none), null);
});

test('only a system problem that asks nothing: the tile says so, and a real problem still comes first', () => {
  assert.equal(attentionFirst([], 0, null, false, 0, true).context, 'Nothing to do now');
  assert.equal(attentionFirst([], 0, null, true, 0, true).context, 'Nothing to do now', 'beside the emails row too');
  assert.equal(attentionFirst([], 0, null, false, 1, true).context, '1\u00a0system problem');
  assert.equal(attentionFirst([problem(1)], 1, '1 failed', false, 0, true).context, '1 failed');
});

test('no open system problem: the tile is exactly as before', () => {
  for (const [latest, total, line, emails] of [
    [[], 0, null, false],
    [[], 0, null, true],
    [[problem(1)], 1, '1 failed', false],
  ]) {
    assert.deepEqual(attentionFirst(latest, total, line, emails, 0), attentionFirst(latest, total, line, emails));
  }
  assert.equal(attentionFirst([], 0, null, false, 0).context, ALL_CLEAR);
});
