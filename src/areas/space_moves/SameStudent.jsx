// Page 2 of the window: "Is it the same student?" (Phase 1.58; design.md section 3.2). One row for one question, yours above
// theirs, with two answers and what the chosen one does; two groups, each with a button for the rows not answered by hand.
// Area: space_moves

import { Fragment, useEffect, useRef } from 'react';
import Check from '@mui/icons-material/Check';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import { effectOf, keyOf, openOnes, pairsOf, restOf } from './moveRules';
import { Facts, Point, TextButton, WarmBox, Whole } from './parts';
import { QUESTIONS, inClasses, withWhom } from './words';

// The groups in their order, with the answer that the group's button gives.
const GROUPS = [
  { match: 'number', answer: 'different' },
  { match: 'name', answer: 'same' },
];

// `unclear`: "All are the same" left it, because its name isn't clear enough.
function Question({ pair, pairs, move, unclear }) {
  const { answers, marked } = move;
  const key = keyOf(pair);
  const { answer } = answers[key];
  const effect = effectOf(pairs, answers, pair);
  const asked = !answer && marked?.key === key; // "Show next" went here
  const { there } = pair;
  const bold = (fact, other) => (fact === other ? fact : <b>{fact}</b>); // what is different
  return (
    <div className="mst-move-pair" data-open={asked || unclear || undefined} data-pair={key}>
      <dl>
        <dt>{QUESTIONS.yours}</dt>
        <dd>
          <Facts facts={[bold(pair.name, there.name), bold(pair.number, there.number), inClasses(pair.classes)]} />
        </dd>
        <dt>{QUESTIONS.there}</dt>
        <dd>
          <Facts facts={[bold(there.name, pair.name), bold(there.number, pair.number), withWhom(there)]} />
        </dd>
      </dl>
      <div
        aria-describedby={`${key}-effect`}
        aria-label={`${pair.name}, ${pair.number}: ${QUESTIONS.title}`}
        className="mst-move-answer"
        role="radiogroup"
      >
        {['same', 'different'].map((value) => (
          <label key={value}>
            {/* a press on the answer that is chosen already counts, too: it's by hand from then on */}
            <input
              checked={answer === value}
              name={key}
              onChange={() => move.answer(pair, value)}
              onClick={() => answer === value && move.answer(pair, value)}
              type="radio"
            />
            <span>
              {answer === value ? <Check aria-hidden="true" /> : null}
              {QUESTIONS[value]}
            </span>
          </label>
        ))}
      </div>
      {effect || asked ? (
        <p data-warn={asked || effect.warn || undefined} id={`${key}-effect`}>
          {effect?.warn ? <ErrorOutline aria-hidden="true" /> : null}
          <span>{effect ? <Whole text={effect.text} /> : QUESTIONS.choose}</span>
        </p>
      ) : null}
    </div>
  );
}

/** `to`: the place the work goes to, by name. */
export default function SameStudent({ move, to }) {
  const { check, answers, marked, trouble } = move;
  const box = useRef(null);
  const pairs = pairsOf(check);
  const open = openOnes(check, answers).length;
  const byHand = (pair) => answers[keyOf(pair)].byHand;

  useEffect(() => {
    if (!marked) return;
    const row = box.current.querySelector(`[data-pair="${marked.key}"]`);
    row.scrollIntoView({ block: 'center' });
    row.querySelector('input').focus({ preventScroll: true });
  }, [marked]);

  return (
    <>
      {trouble ? (
        <WarmBox alert>
          <Point Icon={ErrorOutline} strong={QUESTIONS.changed}>
            {QUESTIONS.thisToo(trouble.count)}
          </Point>
        </WarmBox>
      ) : null}
      <p aria-live="polite" className="mst-move-say">
        {QUESTIONS.intro(to, check.questions.length)} {open && check.questions.length > 1 ? QUESTIONS.open(open) : null}
      </p>
      <div className="mst-move-box" ref={box}>
        {GROUPS.map(({ match, answer }) => {
          const group = check.questions.filter((pair) => pair.match === match);
          const rest = group.length > 1 ? restOf(pairs, answers, group, answer) : [];
          const left = group.filter((pair) => !byHand(pair));
          // "All are the same" was pressed, and some names weren't clear enough for it
          const filled = answer === 'same' && left.some((pair) => answers[keyOf(pair)].answer === 'same');
          const unclear = filled ? left.filter((pair) => !pair.clear) : [];
          return group.length ? (
            <Fragment key={match}>
              <div className="mst-move-sub" tabIndex={-1}>
                <h3>
                  {QUESTIONS[match]}
                  {group.length > 1 ? ` · ${group.length}` : null}
                </h3>
                {rest.length ? (
                  <TextButton
                    data-mst={`move-all-${answer}`}
                    onClick={(event) => {
                      event.currentTarget.parentElement.focus({ preventScroll: true }); // the button goes, its place stays
                      move.answerAll(rest, answer);
                    }}
                  >
                    {QUESTIONS[group.some(byHand) ? 'others' : 'all'][answer]}
                  </TextButton>
                ) : null}
                {unclear.length ? <p role="status">{QUESTIONS.unclear(unclear.length)}</p> : null}
              </div>
              {group.map((pair) => (
                <Question key={keyOf(pair)} move={move} pair={pair} pairs={pairs} unclear={unclear.includes(pair)} />
              ))}
            </Fragment>
          ) : null;
        })}
      </div>
    </>
  );
}
