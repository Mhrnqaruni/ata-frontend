// After "I'm done" (Phase 1.71's follow-up, C7): the page that waits, for the child or for the parent; "The marks are here",
// which only a press opens; and "That didn't work". Whatever happens, the answers are safe.
// Area: family

import { useEffect, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { familyPath } from '../familyPaths';
import { sentenceAfter, waitingSentences } from '../result/waiting';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Steps, Title } from '../ui/parts';
import { TEST } from './testName';
import { afterWords, markingSteps, photoWords, stuckWords } from './testWords';
import '../result/result.css';

/** Looks at the clock every second. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  return now;
}

/** From "I'm done" until the marks are there. `childHere`: it was pressed in this visit, so the child reads this. */
export function WaitingPage({ state, child, attempt, childHere, atComputer }) {
  const name = isolated(child.displayName);
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const { marking } = state;
  const sent = !attempt.handing;
  const paper = Boolean(sent ? marking.photos.length : attempt.photos);
  const words = afterWords(name, { childHere, atComputer, sent });
  const stuck = !sent && attempt.failure ? stuckWords(name, attempt.failure, { paper, atComputer }) : null;
  // From photos it takes as long as making a test: one in three is over half a minute (QA, 24 December 2026).
  const [takes, like] = paper ? ['About a minute.', 'test'] : ['About 20 seconds.'];
  const showing = sentenceAfter(useNow() - (sent ? Date.parse(marking.createdAt) : Infinity), like);
  return (
    // until it's sent, the page itself says that there's no internet
    <InnerPage offline={sent ? undefined : ''}>
      <Title key={words.title} tab={TEST.name}>
        {words.title}
      </Title>
      {words.lead ? <p className="pa-lead">{words.lead}</p> : null}
      {stuck?.small ? (
        <>
          <Message kind="say">{stuck.words}</Message>
          <p className="pa-small">{stuck.small}</p>
        </>
      ) : stuck ? (
        <>
          <Message>{stuck.words}</Message>
          <Button onClick={attempt.again} data-mst="test-try-again">
            Try again
          </Button>
          {paper ? (
            <Button second onClick={attempt.takeBack} data-mst="test-other-photos">
              {photoWords('Take other photos', touch)}
            </Button>
          ) : null}
        </>
      ) : (
        <>
          <div className="pa-card">
            <Steps steps={markingSteps(name, { sent, paper, step: marking?.step })} />
          </div>
          <p className="pa-small rs-changing" aria-live="polite">
            {waitingSentences(takes).map((sentence, n) => (
              <span key={sentence} data-off={n === showing ? undefined : ''}>
                {sentence}
              </span>
            ))}
          </p>
        </>
      )}
    </InnerPage>
  );
}

/** Handed in or marked in this visit, the marks don't come up by themselves: the child may still hold the phone. */
export function MarksPage({ child, onShow }) {
  return (
    <InnerPage>
      <Title tab={TEST.name}>The marks are here</Title>
      <p className="pa-lead">
        {isolated(child.displayName)} has finished the {TEST.word}. Look at the marks yourself first, then with{' '}
        {isolated(child.displayName)}.
      </p>
      <Button onClick={onShow} data-mst="test-show-marks">
        Show the marks
      </Button>
      <Button second to={familyPath(child.id)} data-mst="test-later">
        Later
      </Button>
    </InnerPage>
  );
}

/** Without answers or photos the server takes the last ones, so one press is all. */
export function FailedPage({ child, onRetry }) {
  return (
    <InnerPage>
      <Title>That didn’t work</Title>
      <p className="pa-lead">{isolated(child.displayName)}’s answers are safe.</p>
      <Button onClick={onRetry} data-mst="test-try-again">
        Try again
      </Button>
      <Button second to={familyPath(child.id)} data-mst="back-home">
        Back to Home
      </Button>
    </InnerPage>
  );
}
