// Flashcards (Phase 1.71, design B8): read the question together, show the answer, say whether it was known. At the
// end the hard ones come back, or that's enough for today. The place and the marks are saved as before.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { familyPath } from '../familyPaths';
import useActivityProgress from '../useActivityProgress';
import { wordStyle } from '../ui/bigger';
import { directionOf } from '../ui/inSentence';
import intoSight from '../ui/intoSight';
import Words from '../ui/Words';
import { Button, Message, Quiet } from '../ui/parts';
import { isolated } from '../work/workWords';
import Made, { Nothing } from './Made';
import { cardsOf, deckEnd, deckView, rated, savingNote } from './thingRules';

export default function CardsPage({ activity, child }) {
  // "Try again" after the place couldn't be loaded starts the deck anew, which asks for it once more.
  const [tries, setTries] = useState(0);
  return <Deck key={tries} activity={activity} child={child} onReload={() => setTries((n) => n + 1)} />;
}

function Deck({ activity, child, onReload }) {
  const saved = useActivityProgress(activity, { index: 0, ratings: {}, finished: false });
  const [turned, setTurned] = useState(false);
  const answer = useRef(null);
  useEffect(() => {
    if (!turned) return;
    answer.current.focus({ preventScroll: true }); // a screen reader reads what appeared
    intoSight(answer.current, answer.current.closest('.pa').querySelector('.pa-foot'));
  }, [turned]);
  const { index, finished } = saved.value;
  useEffect(() => window.scrollTo(0, 0), [index, finished]); // a new card starts at the top, as a new question does
  const cards = cardsOf(activity.result);
  const about = { activity, child };
  if (!cards.length)
    return (
      <Made {...about}>
        <Nothing activity={activity} />
      </Made>
    );
  if (!saved.ready && !saved.error) return <Made {...about} waiting />;
  if (!saved.ready)
    return (
      <Made {...about} tip={false} main={<Button onClick={onReload}>Try again</Button>}>
        <Message>We can’t show this just now. Everything is safe.</Message>
      </Made>
    );

  const view = deckView(cards, saved.value);
  const name = isolated(child.displayName);
  // It stands under the buttons, so that they don't move when it comes. "Try again" takes the other phone's place
  // first: the same save sent again would only clash again.
  const note = savingNote(saved);
  const failed = note ? (
    <Message kind={note.press ? 'wrong' : 'say'}>
      {note.words}
      {note.press ? (
        <>
          {' '}
          <Quiet onClick={saved.reload}>Try again</Quiet>
        </>
      ) : null}
    </Message>
  ) : null;
  const restart = (order) => {
    setTurned(false);
    saved.update({ order, index: 0, finished: false });
  };
  const mark = (value) => {
    setTurned(false);
    saved.update(rated(view, saved.value, value));
  };
  const all = cards.map((card) => card.id);

  if (view.finished) {
    const end = deckEnd(cards.length, view.missed.length, name);
    return (
      <Made
        {...about}
        title={end.title}
        main={
          view.missed.length ? (
            <>
              <Button onClick={() => restart(view.missed)} data-mst="cards-hard">
                {end.button}
              </Button>
              <Button second to={familyPath(child.id)} data-mst="cards-done">
                That’s enough for today
              </Button>
            </>
          ) : (
            <Button to={familyPath(child.id)} data-mst="cards-done">
              {end.button}
            </Button>
          )
        }
        after={failed}
        links={<Quiet onClick={() => restart(all)}>Start again</Quiet>}
      >
        {end.line ? <p className="pa-lead">{end.line}</p> : null}
      </Made>
    );
  }
  return (
    <Made
      {...about}
      childReads
      atFoot
      tip={false}
      main={
        turned ? (
          <div className="pa-flash-rate">
            <Button second onClick={() => mark('practise')} data-mst="card-not-yet">
              Not yet
            </Button>
            <Button onClick={() => mark('got_it')} data-mst="card-knew">
              <span className="pa-wide-words">{name} knew it</span>
              <span className="pa-short-words">Knew it</span>
            </Button>
          </div>
        ) : (
          <Button onClick={() => setTurned(true)} data-mst="card-show">
            Show the answer
          </Button>
        )
      }
      after={failed}
      links={
        view.i > 0 ? (
          <Quiet
            onClick={() => {
              setTurned(false);
              saved.update({ index: view.i - 1 });
            }}
          >
            Back one card
          </Quiet>
        ) : null
      }
    >
      <p className="pa-small" role="status">
        Card {view.i + 1} of {view.round.length}
      </p>
      <section className="pa-card pa-flash" aria-label={`Card ${view.i + 1}`}>
        <p className="pa-flash-front" dir={directionOf(view.card.front)} style={wordStyle(view.card.front)}>
          <Words text={view.card.front} />
        </p>
        {/* The answer has its room from the start, so that the buttons under the card don't move. */}
        <div
          className="pa-flash-back"
          data-hidden={turned ? undefined : ''}
          ref={answer}
          tabIndex={-1}
          style={wordStyle(view.card.back, view.card.why)}
        >
          <p dir={directionOf(view.card.back)}>
            <Words text={view.card.back} />
          </p>
          {view.card.why ? (
            <p className="pa-small" dir={directionOf(view.card.why)}>
              <Words text={view.card.why} />
            </p>
          ) : null}
        </div>
      </section>
    </Made>
  );
}
