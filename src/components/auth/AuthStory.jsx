// The left half of the way in, on a computer: the picture that belongs to the open page (design K1 and K3 of Phase 1.71's
// second follow-up). Both pictures lie one over the other, so that one can turn into the other, and back (leftChange.js).
// Area: identity

import { Suspense, lazy, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import leftChange from './leftChange';
import './authStory.css';

// The pictures come after the form, so nobody waits for them. One that doesn't come leaves its half plainly blue.
const picture = (load) => lazy(() => load().catch(() => ({ default: () => null })));
const GradingLine = picture(() => import('./GradingLine'));
const BothSides = picture(() => import('./BothSides'));

const LABELS = { marking: 'How marking works in MySmartTeach', cards: 'MySmartTeach at home and at school' };
// The marking picture's story stands still while it comes or goes, and begins again once it's back.
const STORY = { marking: 'runs', both: 'waits', cards: 'rewinds' };

/** `beside`: 'marking' or 'cards'; nothing until the first page stands. */
export default function AuthStory({ beside }) {
  const half = useRef(null);
  const last = useRef(beside);
  const [turn] = useState(() => leftChange());
  const [shows, setShows] = useState(beside); // 'both' while one turns into the other

  useLayoutEffect(() => {
    if (last.current === beside) return;
    const turning = last.current ? turn(half.current, beside === 'cards') : null;
    last.current = beside;
    setShows(turning ? 'both' : beside);
    turning?.then((end) => {
      if (!end) return; // turned round on the way
      flushSync(() => setShows(beside)); // the picture stands in its place before its movements are taken away
      end();
    });
  }, [beside, turn]);

  return (
    <aside ref={half} aria-label={LABELS[beside]} className="mst-auth-story" data-shows={shows}>
      {beside ? (
        <>
          <Suspense fallback={null}>
            <div data-picture="marking">
              <GradingLine story={STORY[shows]} />
            </div>
          </Suspense>
          <Suspense fallback={null}>
            <div data-picture="cards">
              <BothSides />
            </div>
          </Suspense>
        </>
      ) : null}
    </aside>
  );
}
