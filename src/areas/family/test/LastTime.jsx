// "Last time" (Phase 1.71's follow-up, D78): while a new try is under way, the older result has its row on that page, as in
// the list, and opens over it. Without an older one there's nothing.
// Area: family

import { Row, Rows } from '../ui/parts';
import Sign from '../ui/Sign';
import { Facts } from '../work/WorkRows';
import { lastTime } from './resultRules';

export default function LastTime({ state, views }) {
  if (!views.last) return null;
  const { percent, ...facts } = lastTime(state);
  return (
    <Rows>
      <Row
        lead={<Sign percent={percent} kind="test" />}
        title="Last time"
        small={<Facts {...facts} />}
        onClick={() => views.open('last')}
        data-mst="test-last"
      />
    </Rows>
  );
}
