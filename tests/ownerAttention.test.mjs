// Overview answers "Is anything wrong?" first (Phase 1.62, design §3.19, C3): the list's top 5, and the tile's line.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CLEAR, attentionFirst } from '../src/areas/owner/pages/overviewAttention.js';

const problem = (n) => ({ task_kind: 'assessment', task_id: `t${n}` });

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
});
