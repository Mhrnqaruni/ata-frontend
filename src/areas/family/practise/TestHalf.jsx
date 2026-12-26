// A test on "Practise" (follow-up, design C6): the same field, then the choices, all open, and one button at the foot.
// Area: family

import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { counted, SENDING } from '../photo/addRules';
import { TEST } from '../test/testName';
import { PickOne, PickSome, Question } from '../ui/Choices';
import { isolated } from '../ui/inSentence';
import { Button, Message } from '../ui/parts';
import useProblems from '../ui/useProblems';
import { fromBoth, yearsOf } from '../library/libraryRules';
import About from './About';
import { answersFor, cardProblems, MOST, OTHER, TEST_COUNTS, TEST_FULL, testProblems } from './choiceRules';
import HowHard from './HowHard';
import { TopicToType, useNewestTopic } from './NewestTopic';
import './practise.css';

const FORM = 'practise-test'; // the button stands outside it, at the foot of the screen
const COUNTS = TEST_COUNTS.map((value) => ({ value }));

/** On a phone "Done" closes the keyboard, so that the choices are seen; on a computer Enter presses the page's button. */
const onPhone = () => window.matchMedia('(pointer: coarse)').matches;
const done = (event) => {
  if (event.key !== 'Enter' || !onPhone()) return;
  event.preventDefault();
  event.currentTarget.blur();
};

/** Four numbers, or "Other": then a number is typed in that word's place. */
function HowMany({ count, typed, full, wrong, onChange, inputRef }) {
  const field = useRef(null);
  function pick(value, { nativeEvent }) {
    flushSync(() => onChange({ count: value })); // a phone opens its keyboard only while the finger's press goes on
    if (value === OTHER && nativeEvent.detail) field.current.focus(); // no detail: the arrow keys, which go on from there
  }
  const other = {
    value: OTHER,
    words: 'Other',
    field: (
      <input
        ref={(node) => inputRef((field.current = node))}
        className="pa-number"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={3}
        aria-label={`Another number, up to ${MOST}`}
        aria-invalid={wrong ? true : undefined}
        value={typed}
        onChange={(event) => onChange({ count: OTHER, typed: event.target.value })}
        onKeyDown={done}
        data-mst="test-count-typed"
      />
    ),
  };
  return (
    <Question ask="How many questions?" small={count === OTHER ? TEST_FULL : full} wrong={wrong}>
      <PickOne options={[...COUNTS, other]} value={count} onPick={pick} mst="test-count" />
    </Question>
  );
}

/**
 * `card` is the page's useCard(); `choices` is { count, typed, level, answerKinds }, `onChoose(part)` changes it; `full`
 * says why it isn't the number she typed. `onMake()` makes the test; `gone` is useMakingAt()'s.
 */
export default function TestHalf({ child, card, choices, full, onChoose, busy, gone, onMake }) {
  const { wrong, refs, stop, clear } = useProblems(['pages', 'topic', 'count', 'answerKinds']);
  const newest = useNewestTopic(child.id);
  const form = useRef(null);
  const year = child.gradeLevel;
  const used = counted(card.rows);
  const both = fromBoth(used, card.chapters);
  const choose = (name) => (part) => {
    onChoose(part);
    clear(name);
  };
  function takeTopic(text) {
    card.change({ text });
    clear('topic');
    // On to "How many questions?", to the picked number: a phone's keyboard stays closed there.
    const picked = form.current.querySelector('.pa-one-of input:checked');
    picked.focus({ preventScroll: true });
    picked.closest('fieldset').scrollIntoView({ block: 'center' });
  }
  function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!stop({ ...cardProblems(card), ...testProblems(choices) })) return onMake();
    // The words for the first mistake come into sight, in the middle: the bars would cover them at the top and the foot.
    requestAnimationFrame(() => form.current?.querySelector('.pa-wrong')?.scrollIntoView({ block: 'center' }));
  }
  return (
    <>
      <p className="pa-lead">
        {isolated(child.displayName)} answers all the questions first. Then you see the marks. Here, or on paper.
      </p>
      <form ref={form} id={FORM} className="pa-form" onSubmit={submit} noValidate>
        <div className="pa-card">
          <About
            child={child}
            card={card}
            wrong={wrong}
            refs={refs}
            clear={clear}
            gone={gone}
            onEnter={(event) => (onPhone() ? event.currentTarget.blur() : submit(event))}
            enterKeyHint="done"
            quick={<TopicToType {...newest} onPick={takeTopic} />}
          />
          {both ? <p className="pa-small">{both}</p> : null}
        </div>
        <div className="pa-card">
          <HowMany
            count={choices.count}
            typed={choices.typed}
            full={full}
            wrong={wrong.count}
            onChange={choose('count')}
            inputRef={refs.count}
          />
          <HowHard
            level={choices.level}
            year={year}
            years={yearsOf(card.chapters, used.length > 0, year)}
            onPick={(level) => onChoose({ level })}
            mst="test-level"
          />
          <Question ask="What kind of answers?" wrong={wrong.answerKinds}>
            <PickSome
              options={answersFor(year).offered}
              ticked={choices.answerKinds}
              onChange={(answerKinds) => choose('answerKinds')({ answerKinds })}
              firstRef={refs.answerKinds}
              mst="test-answers"
            />
          </Question>
        </div>
      </form>
    </>
  );
}

/** "Make the test" at the foot of the screen, with the words for what went wrong over it. */
export function TestFoot({ busy, problem, sending }) {
  return (
    <footer className="pa-foot" style={{ display: 'grid', gap: 10 }}>
      {problem ? <Message>{problem}</Message> : null}
      <Button
        type="submit"
        form={FORM}
        busy={busy || sending}
        busyWords={sending ? SENDING : undefined}
        data-mst="make-test"
      >
        {TEST.make}
      </Button>
    </footer>
  );
}
