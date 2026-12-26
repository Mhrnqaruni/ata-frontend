// Home's card for the one next step (Phase 1.71, design B2, C10): a short path of what was and what comes next. Its words
// come from cardWords.js. It never gets shorter while the parent looks, so nothing below jumps.
// Area: family

import { useLayoutEffect, useRef, useState } from 'react';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useMediaQuery } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { itemPath } from '../familyPaths';
import { useMaking, wish } from '../making';
import { parentApi } from '../parentApi';
import { problemWords } from '../problemWords';
import { photoWords } from '../test/testWords';
import { directionOf } from '../ui/inSentence';
import { KIND_ICONS } from '../ui/kindIcons';
import { Button, Message, Quiet } from '../ui/parts';
import { Kind, Score } from '../ui/Score';
import Words from '../ui/Words';
import { stepCard } from './cardWords';
import { laterKey } from './later';
import { stepTarget } from './nextStep';

function useKeepHeight() {
  const node = useRef(null);
  const tallest = useRef(0);
  useLayoutEffect(() => {
    if (!node.current) return;
    tallest.current = Math.max(tallest.current, node.current.offsetHeight);
    node.current.style.minHeight = `${tallest.current}px`;
  });
  return node;
}

export default function NextCard({ child, home, step, onLater }) {
  const card = useKeepHeight();
  return (
    <section ref={card} className="pa-card pa-next" data-row={step.row}>
      <Step key={laterKey(step)} child={child} home={home} step={step} onLater={onLater} />
    </section>
  );
}

/** "Try again": the same photo or wish once more, then its own page, which waits with the parent. */
function useAgain(childId, step) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function again() {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      const made = await parentApi.again(childId, step.activityId);
      navigate(itemPath(childId, step.kind, made?.id ?? step.activityId));
    } catch (error) {
      setProblem(problemWords(error));
      setBusy(false);
    }
  }
  return { again, busy, problem };
}

// What comes next has the picture of what its button opens; tomorrow has none, so it's the calendar.
const NEXT_ICONS = { quiz: KIND_ICONS.quiz, explain: KIND_ICONS.question };

/**
 * One place on the path: its picture, and beside it when, what, and how much. `now`: there's something to do in it. With `to` all
 * of it opens that page: "Homework · 5 right, 4 not right" is the first thing that a parent presses (QA, 26 December). The
 * arrow, `goes`, stands there only when the card's button leads somewhere else.
 */
const Place = ({ picture, small, title, text, now, to, goes }) => (
  <li data-now={now ? '' : undefined}>
    <span className="pa-path-pic">{picture}</span>
    <div>
      {small ? <p className="pa-small">{small}</p> : null}
      <h2 className="pa-h2">
        {to ? (
          <Link to={to} dir={directionOf(title)} data-mst="next-was">
            <Words text={title} />
          </Link>
        ) : (
          <span dir={directionOf(title)}>
            <Words text={title} />
          </span>
        )}
      </h2>
      {text ? (
        <p dir={directionOf(text)}>
          <Words text={text} />
        </p>
      ) : null}
    </div>
    {goes ? <ChevronRightRounded className="pa-path-go" aria-hidden /> : null}
  </li>
);

function Step({ child, home, step, onLater }) {
  const { was, next, action, later, ai, percent, kind } = stepCard(step, child);
  const goes = action ? stepTarget(step, action, { childId: child.id, home }) : null;
  const its = itemPath(child.id, step.kind, step.activityId);
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const making = useMaking();
  const trying = useAgain(child.id, step);
  const problem = making.problem || trying.problem;
  const press = () => (goes.again ? trying.again() : making.make(wish(goes.wish)));
  return (
    <>
      <ol className="pa-path">
        {was ? (
          <Place
            {...was}
            to={its}
            goes={goes?.to !== its}
            picture={percent === null ? <Kind icon={KIND_ICONS[kind]} /> : <Score percent={percent} />}
          />
        ) : null}
        {next ? (
          <Place {...next} now={Boolean(action)} picture={<Kind icon={NEXT_ICONS[action?.act] ?? EventRounded} />} />
        ) : null}
      </ol>
      {action ? (
        <Button
          icon={action.photo ? PhotoCameraRounded : undefined}
          second={action.second}
          busy={making.busy || trying.busy}
          {...(goes.to ? { to: goes.to, state: goes.state } : { onClick: press })}
          data-mst="next-step"
        >
          {action.photo ? photoWords(action.words, touch) : action.words}
        </Button>
      ) : null}
      {problem ? <Message>{problem}</Message> : null}
      {ai || later ? (
        <div className="pa-next-end">
          {ai ? <span className="pa-small">A computer (AI) wrote this.</span> : null}
          {later ? (
            <Quiet plain onClick={onLater} data-mst="next-later">
              Later
            </Quiet>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
