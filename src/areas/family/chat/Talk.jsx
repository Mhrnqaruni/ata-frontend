// The talk inside the chat's panel, the only part that scrolls (follow-up 2, K9 to K16): what she has asked on her newest day,
// with a button to what's before it, or three questions to press where nothing has been asked yet.
// Area: family

import { Fragment, useMemo, useState } from 'react';
import CannotShow from '../ask/CannotShow';
import Turn from '../ask/Turn';
import useTakeOut from '../ask/useTakeOut';
import { Message, Quiet, Shape } from '../ui/parts';
import After from './After';
import Opening from './Opening';
import { earlierWords, foldAt, newestDay, shownDays } from './dayRules';
import { askedIn, isSameCard, nextPlace } from './nextRules';
import { isMade, startsLeft, startsOf } from './thingWords';
import useTalkPlace from './useTalkPlace';

const NONE = [];

/** `about`, `talk`, `at` and `onAsk` are ChatPanel's; `onNext(place)` goes on with that question. */
export default function Talk({ about, talk, at, onAsk, onNext }) {
  const { child, kind, activity, rows, writing, ownOf, isAtEnd } = about;
  const { messages, isLoading, isFailed, olderProblem } = talk;
  const name = child.displayName;
  // As it was when it opened: tomorrow's first question doesn't fold today's away under her eyes. When she has taken out all
  // that stood there, it's the newest day before it.
  const [start, setStart] = useState(null);
  const { shown, earlier } = useMemo(() => foldAt(messages, start), [messages, start]);
  if (!isLoading && messages.length && (start === null || !shown.length)) setStart(newestDay(messages));
  const { box, onScroll } = useTalkPlace(shown, at);
  const { outOf, question } = useTakeOut(talk, { name, kind });
  const more = earlierWords({ shown, earlier }, talk);
  function showEarlier() {
    setStart(0);
    if (talk.hasOlder) void talk.loadOlder();
    box.current.focus({ preventScroll: true }); // the button goes
  }
  // A sentence of a piece of writing has no number that she could type.
  const withAsked = (message) => (writing ? message : { ...message, asked: askedIn(message, rows) });
  const canCount = rows.some((_, place) => ownOf(place));
  const starts = startsOf({ kind, rows, name });
  const made = isMade(kind); // then nothing on the page can be pressed for these, and there's no "Next"
  // "Next: question 3(b)" after an answer about the question at `place`.
  function nextAfter(place) {
    const next = nextPlace(rows, place, messages.map(withAsked));
    return next < 0 ? null : { number: writing ? '' : rows[next].number, onPress: () => onNext(next) };
  }
  return (
    <div className="pa-chat-talk" ref={box} onScroll={onScroll} tabIndex={-1}>
      <div>
        {isLoading && !messages.length ? <Shape /> : null}
        {isFailed && !messages.length ? <CannotShow error={talk.error} onRetry={() => talk.reload()} /> : null}
        {!isLoading && !isFailed && !messages.length ? (
          <Opening kind={kind} name={name} questions={starts} onPress={onAsk} />
        ) : null}
        {more ? (
          <div className="pa-earlier">
            <Quiet onClick={showEarlier} data-mst="chat-earlier">
              {more}
            </Quiet>
          </div>
        ) : null}
        {olderProblem ? <Message>{olderProblem}</Message> : null}
        {shownDays(shown).map(({ day, items }) => (
          <Fragment key={day}>
            {day ? <p className="pa-chat-day">{day}</p> : null}
            {items.map((message) => {
              const { id, parts } = message;
              const answer = withAsked(message);
              const { asked } = answer;
              const isNewest = message === shown.at(-1);
              return (
                <Turn
                  key={id}
                  childId={child.id}
                  {...{ name, message, isNewest }}
                  hasCard={!made || !isSameCard(message, shown[shown.indexOf(message) - 1])}
                  hasSteps={!made || Boolean(asked)}
                  onRetry={talk.retry}
                  onOut={outOf(message)}
                >
                  {parts ? (
                    <After
                      {...{ child, activity, isNewest, canCount }}
                      message={answer}
                      hasCard={Boolean(message.asked)}
                      own={asked ? ownOf(asked.place) : null}
                      next={asked && isNewest && !made ? nextAfter(asked.place) : null}
                      others={made && isNewest && (!asked || isAtEnd) ? startsLeft(starts, messages) : NONE}
                      onAsk={(text) => onAsk(text, asked?.place)}
                      onOther={(text) => onAsk(text)}
                    />
                  ) : null}
                </Turn>
              );
            })}
          </Fragment>
        ))}
      </div>
      {question}
    </div>
  );
}
