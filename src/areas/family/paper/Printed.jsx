// A text on paper (Phase 1.71's follow-up, C9): drawn as on the page, with formulas and sums, and with a book's quotes.
// Area: family

import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { printed } from './paperRules';

export const Text = ({ of }) => <Words text={printed(of)} />;

/** Behind words of ours: one in another alphabet runs its own way, and ours in front of it ours. */
export const OwnWay = ({ of }) => (
  <bdi dir={directionOf(of)}>
    <Text of={of} />
  </bdi>
);
