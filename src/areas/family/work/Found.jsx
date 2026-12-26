// What a word or a filter found in a child's work (Phase 1.71, design K17): how many, and one list without days, newest
// first, where each row says its day itself. Or a card that says there's nothing, with one button that leads on.
// Area: family

import { useEffect } from 'react';
import { theirs } from '../familyWords';
import { useFamily } from '../useFamily';
import { Button, Quiet } from '../ui/parts';
import { foundWords, mayBeElsewhere, nothingWords } from './findRules';
import useWork from './useWork';
import { isolated } from './workWords';

/** `page` is the first one that came, with what it was `asked` for; `children`: its rows. */
export default function Found({ page: { asked, found }, onEverything, onAllKinds, children }) {
  const { child, announce } = useFamily();
  const looks = !found && mayBeElsewhere(asked);
  const elsewhere = useWork(child.id, { word: asked.word }, looks);
  const others = looks && !elsewhere.isPlaceholderData ? elsewhere.data?.pages[0].found : 0;
  const isKnown = others !== undefined || elsewhere.isError;
  const nothing = nothingWords(asked, others);
  const said = found ? foundWords(found) : isKnown ? `${nothing.title}. ${nothing.text}` : '';
  useEffect(() => {
    if (said) announce(said);
  }, [said, asked, announce]);

  const everything = `See all of ${theirs(isolated(child.displayName))} work`;
  if (!isKnown) return null; // a tenth of a second
  if (found)
    return (
      <section className="pa-day">
        <div className="pa-headline">
          <h2 className="pa-h2">{said}</h2>
          <Quiet onClick={onEverything} data-mst="work-everything">
            {everything}
          </Quiet>
        </div>
        {children}
      </section>
    );
  return (
    <section className="pa-card pa-none">
      <h2 className="pa-h2">{nothing.title}</h2>
      <p>{nothing.text}</p>
      <Button second onClick={others ? onAllKinds : onEverything} data-mst="work-show-again">
        {nothing.button ?? everything}
      </Button>
    </section>
  );
}
