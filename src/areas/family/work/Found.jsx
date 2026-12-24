// What the search in a child's work found (Phase 1.71's follow-up, C4): one list without days, newest first, where each
// row says its day itself. Or a card that says there's nothing, with one button that leads on.
// Area: family

import { useEffect } from 'react';
import { useFamily } from '../useFamily';
import { Button } from '../ui/parts';
import { foundWords, nothingWords } from './findRules';
import useWork from './useWork';

/** `asked`: the kind and the word this result belongs to; `children`: its rows, `count` of them, and `more` to come. */
export default function Found({ asked: { kind, word }, count, more, choice, children }) {
  const { child, announce } = useFamily();
  const elsewhere = useWork(child.id, { word }, !count && kind !== 'all');
  const others = elsewhere.isPlaceholderData ? undefined : elsewhere.data?.pages[0];
  const known = count || kind === 'all' || others || elsewhere.isError; // whether other kinds have it
  const has = count ? 0 : (others?.items.length ?? 0);
  const nothing = nothingWords({ word, kind, others: has, more: Boolean(others?.next) });
  let said = '';
  if (known) said = count ? foundWords(count, more) : `${nothing.title}. ${nothing.text}`;
  useEffect(() => {
    if (said) announce(said);
  }, [said, kind, word, announce]);

  if (!known) return null; // a tenth of a second
  if (count)
    return (
      <section className="pa-day">
        <h2 className="pa-h2 pa-gap">{said}</h2>
        {children}
      </section>
    );
  return (
    <section className="pa-card pa-nothing">
      <h2 className="pa-h2">{nothing.title}</h2>
      <p>{nothing.text}</p>
      <Button second onClick={() => (has ? choice.press('all') : choice.everything())} data-mst="work-show-again">
        {nothing.button}
      </Button>
    </section>
  );
}
