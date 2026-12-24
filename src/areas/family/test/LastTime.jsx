// "Last time" (Phase 1.71's follow-up, D78): while a new try is under way, the older result has its row on that page, as in
// the list, and opens over it. Without an older one there's nothing.
// Area: family

import { KIND_ICONS } from '../ui/kindIcons';
import { Row, Rows } from '../ui/parts';
import { Kind, Score } from '../ui/Score';
import { lastTime } from './resultRules';

export default function LastTime({ state, views }) {
  if (!views.last) return null;
  const { percent, small } = lastTime(state);
  return (
    <Rows>
      <Row
        lead={percent === null ? <Kind icon={KIND_ICONS.test} /> : <Score percent={percent} />}
        title="Last time"
        small={small}
        onClick={() => views.open('last')}
        data-mst="test-last"
      />
    </Rows>
  );
}
