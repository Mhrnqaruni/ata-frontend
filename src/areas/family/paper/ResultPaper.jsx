// The paper of a result, for the child (Phase 1.71's follow-up, C9), the same for a test, a quiz and homework: the circle, a
// kind word that's true, and every question. What stands on it: resultSheet.js.
// Area: family

import { theirs } from '../familyWords';
import { directionOf, inSentence, isolated } from '../ui/inSentence';
import { findSteps } from '../ui/steps';
import { kindAndTopic, topicOf } from '../work/workWords';
import { OwnWay, Text } from './Printed';
import SharePage from './SharePage';
import { fileName, hasBigLetters, longDay } from './paperRules';
import './resultPaper.css';

const LONG_TOPIC = 24; // letters: a longer one would fill the top of a small phone, so the arrow only says "Test"
const BLUE = '#2f4bc9';
const PALE = '#cdd7f3';

/** A circle, filled by `share` (0 to 1). */
const Ring = ({ share, colour = BLUE, ...svg }) => (
  <svg viewBox="0 0 40 40" fill="none" strokeWidth="4" aria-hidden {...svg}>
    <circle cx="20" cy="20" r="17.6" stroke={PALE} />
    {share > 0 ? (
      <circle
        cx="20"
        cy="20"
        r="17.6"
        stroke={colour}
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray={`${Math.round(100 * share)} 100`}
        transform="rotate(-90 20 20)"
      />
    ) : null}
  </svg>
);

const SHAPES = {
  right: { full: true, path: 'M7 12.5l3.4 3.4L17 9' },
  next: { full: true, path: 'M7 12h10M13 8l4 4-4 4' },
  not: { path: 'M12 6.8v6.4M12 17v.1' },
  none: { path: 'M8 12h8' },
};

/** Each sign has a shape of its own, so that it's clear without its colour, too. */
function Sign({ kind, share }) {
  if (kind === 'part') return <Ring share={share} strokeWidth="7" width="22" height="22" />;
  const { full, path } = SHAPES[kind];
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="11" stroke="currentColor" strokeWidth="1.6" fill={full ? 'currentColor' : 'none'} />
      <path d={path} stroke={full ? '#fff' : 'currentColor'} strokeWidth="2.4" />
    </svg>
  );
}

const Head = ({ sheet: { percent, title, count, kind, about, at } }) => (
  <div className="pp-hero">
    {percent ? (
      <div className="pp-ring">
        <Ring share={percent / 100} colour={percent === 100 ? '#2c8a48' : BLUE} width="132" height="132" />
        <b>{percent}%</b>
      </div>
    ) : null}
    <div>
      <h1>{title}</h1>
      {count ? <strong>{count}</strong> : null}
      <p>
        {kindAndTopic(kind, about)} · {longDay(at)}
      </p>
    </div>
  </div>
);

const Topic = ({ sign, title, children }) =>
  children ? (
    <div>
      <h2>
        <span data-sign={sign}>
          <Sign kind={sign} />
        </span>
        {title}
      </h2>
      <p>
        <OwnWay of={children} />
      </p>
    </div>
  ) : null;

/** The reason: numbered steps one to a line, as on the pages (Explained), and everything else as a paragraph. */
function Why({ text }) {
  const { before, steps, after } = findSteps(text) ?? { before: text, steps: [], after: '' };
  return (
    <>
      {before ? (
        <p dir={directionOf(before)}>
          <Text of={before} />
        </p>
      ) : null}
      {steps.length ? (
        <ol className="pp-numbered" dir={directionOf(text)}>
          {steps.map((step, n) => (
            <li key={n}>
              <b>{n + 1}.</b>
              <span>
                <Text of={step} />
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {after ? <Why text={after} /> : null}
    </>
  );
}

function Row({ row }) {
  const { number, question, sign, share, mark, picked, wrote, nothing, answer, better, why } = row;
  return (
    <div className="pp-row pp-done" data-free={number ? undefined : ''}>
      {number ? <span className="pp-no">{number}</span> : null}
      <div>
        <b dir={directionOf(question)}>
          <Text of={question} />
        </b>
        <div className={picked ? 'pp-side' : undefined}>
          {wrote || nothing ? (
            <p>
              {wrote ? (
                <>
                  <em>{picked ? 'You picked:' : 'You wrote:'}</em> <OwnWay of={wrote} />
                </>
              ) : (
                nothing
              )}
            </p>
          ) : null}
          {answer ? (
            <p>
              <em>{better ? 'Better:' : 'Right answer:'}</em>{' '}
              <b>
                <OwnWay of={answer} />
              </b>
            </p>
          ) : null}
        </div>
        {why ? <Why text={why} /> : null}
      </div>
      {mark ? (
        <span className="pp-mark" data-sign={sign || undefined}>
          {sign ? <Sign kind={sign} share={share} /> : null}
          <span>{mark}</span>
        </span>
      ) : null}
    </div>
  );
}

function resultPaper(sheet, child) {
  const { about, at, forChild, can, next, heading, rows, small } = sheet;
  const name = isolated(child.displayName);
  const topic = inSentence(topicOf(about));
  return {
    file: fileName(child.displayName, 'result', topic, at),
    corner: [name, child.gradeLevel].filter(Boolean).join(' · '),
    foot: [topic ? `Result: ${topic}` : 'Result', `${name} · ${longDay(at)}`],
    big: hasBigLetters(child),
    blocks: [
      { el: <Head sheet={sheet} /> },
      forChild && {
        el: (
          <div className="pp-dear">
            <b>For you, {name}</b>
            <p dir={directionOf(forChild)}>
              <Text of={forChild} />
            </p>
          </div>
        ),
      },
      (can || next) && {
        el: (
          <div className="pp-topics">
            <Topic sign="right" title="You can do this">
              {can}
            </Topic>
            <Topic sign="next" title="Practise this next">
              {next}
            </Topic>
          </div>
        ),
      },
      { el: <h2 className="pp-every">{heading}</h2>, keep: true },
      ...rows.flatMap((row, n) => [
        row.sheet && row.sheet !== rows[n - 1]?.sheet && { el: <p className="pp-sheet">{row.sheet}</p>, keep: true },
        { el: <Row row={row} />, question: true, keep: n === rows.length - 1 }, // the last line never stands alone
      ]),
      { el: <p className="pp-small">{small}</p> },
    ].filter(Boolean),
  };
}

/** The page over a result that shows its paper. `sheet` is resultSheet.js's, `backTo` the result's own address. */
export default function ResultPaperPage({ sheet, child, backTo }) {
  const name = isolated(child.displayName);
  const { kind, about } = sheet;
  return (
    <SharePage
      make={() => resultPaper(sheet, child)}
      title={`${theirs(name)} result`}
      lead={(pages) => `${pages}, written for ${name}.`}
      where={{ backTo, backWords: kindAndTopic(kind, about.length > LONG_TOPIC ? '' : about) }}
    />
  );
}
