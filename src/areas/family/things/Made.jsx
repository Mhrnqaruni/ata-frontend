// What the cards, story, map and explanation pages share (Phase 1.71, design B8): the way back, the title, one main
// button, "Ask about it" and, last of all, what it was made from and that a computer made it.
// Area: family

import { useLocation } from 'react-router-dom';
import useAskLink from '../ask/useAskLink';
import { forChild } from '../familyWords';
import { useMaking, wish } from '../making';
import { materialsOf } from '../photo/fileWords';
import { InnerPage } from '../ui/Frame';
import { directionOf } from '../ui/inSentence';
import MadeFrom from '../ui/MadeFrom';
import Words from '../ui/Words';
import { Button, Message, Quiet, QuietLinks, Shape, Title } from '../ui/parts';
import { askAbout, quizAbout, titleOf } from './thingRules';
import './things.css';

const TABS = { flashcards: 'Cards', story: 'Story', mindmap: 'Mind map', learn: 'Explanation' }; // never a child's name

/** "Make a quiz about it": one press makes it and opens its page. Nothing when there's nothing to make it from. */
export function QuizButton({ activity }) {
  const making = useMaking();
  const what = quizAbout(activity);
  if (!what) return null;
  return (
    <>
      {making.problem ? <Message>{making.problem}</Message> : null}
      <Button busy={making.busy} onClick={() => making.make(wish(what))} data-mst="make-quiz">
        Make a quiz about it
      </Button>
    </>
  );
}

/** What an old result without its parts says, instead of an empty box. */
export function Nothing({ activity }) {
  const words = activity.result?.message || 'There is nothing to show here.';
  return (
    <p className="pa-lead" dir={directionOf(words)}>
      {words}
    </p>
  );
}

/**
 * `main` is the one main button and `after` what comes under it; `links` are quiet ones over "Ask about it", and
 * `tip` the old result's next step. `title` takes the name's place when the page has a result to say. While `waiting`,
 * only the title and the shape, so that nothing under them moves when the rest comes. `childReads`: the child reads it.
 * `atFoot`: `main`, with `after` over it, stands in the bar at the foot as on a question's page, so that a long text
 * can't push it out of sight.
 */
export default function Made({
  activity,
  child,
  title = '',
  main = null,
  after = null,
  links = null,
  tip = true,
  waiting = false,
  childReads = false,
  atFoot = false,
  children,
}) {
  const from = useLocation().state?.from === 'work' ? 'work' : 'home';
  const ask = askAbout(activity, child.displayName);
  const askLink = useAskLink(child.id);
  const next = tip ? forChild(activity.result?.nextStep, child.displayName) : '';
  const foot =
    atFoot && !waiting ? (
      <footer className="pa-foot" style={{ display: 'grid', gap: 10 }}>
        {after}
        {main}
      </footer>
    ) : null;
  return (
    <InnerPage from={from} foot={foot} childReads={childReads}>
      {/* a new title, a new heading: it takes the focus, so that a result is heard */}
      <Title key={title ? 'result' : 'name'} tab={TABS[activity.kind]}>
        {title || titleOf(activity)}
      </Title>
      {waiting ? (
        <Shape />
      ) : (
        <>
          {children}
          {next ? (
            <p className="pa-lead" dir={directionOf(next)}>
              <Words text={next} />
            </p>
          ) : null}
          {atFoot ? null : main}
          {atFoot ? null : after}
          <QuietLinks>
            {links}
            {ask ? (
              <Quiet {...askLink(ask, materialsOf(activity))} data-mst="ask-about">
                Ask about it
              </Quiet>
            ) : null}
          </QuietLinks>
          <MadeFrom activity={activity} />
          <p className="pa-small pa-made-by">A computer (AI) made this. It can make mistakes.</p>
        </>
      )}
    </InnerPage>
  );
}
