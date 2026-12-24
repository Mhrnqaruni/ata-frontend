// The test to print, and its answers for the parent (Phase 1.71's follow-up, C9): two papers, never one. On the child's
// there are no answers, not even hidden ones.
// Area: family

import { noMinutes } from '../helps';
import { allMarks, marksWords, timeWords } from '../test/testWords';
import { TEST } from '../test/testName';
import { directionOf, inSentence, isolated } from '../ui/inSentence';
import { kindAndTopic, topicOf } from '../work/workWords';
import { OwnWay, Text } from './Printed';
import { fileName, hasBigLetters, isYoung, longDay, roomFor, withoutGap } from './paperRules';

const LETTERS = 'ABCDEFGH';
const LONG_OPTION = 32; // letters: longer ones stand one under the other
const SQUARE = 19; // px, in papers.css

const counted = (questions) => (questions.length === 1 ? '1 question' : `${questions.length} questions`);
const footOf = ({ title, createdAt }, name) => [
  kindAndTopic('test', title),
  `${isolated(name)} · ${longDay(createdAt)}`,
];

const Lines = ({ count }) => Array.from({ length: count }, (_, n) => <div key={n} className="pp-line" />);

const Options = ({ options }) => (
  <ol className="pp-pick" data-long={options.some((option) => option.length > LONG_OPTION) ? '' : undefined}>
    {options.map((option, n) => (
      <li key={option}>
        <b>{LETTERS[n]}</b>
        <span dir={directionOf(option)}>
          <Text of={option} />
        </span>
      </li>
    ))}
  </ol>
);

/** The place to write in, by roomFor(). */
function Room({ room, options }) {
  const { tick, box, squares, sought, list, lines } = room;
  if (tick) return <Options options={options} />;
  if (box) return room.after ? null : <span className="pp-box" />;
  if (squares)
    return (
      <>
        <div className="pp-squares" style={{ minHeight: SQUARE * squares }} />
        {sought === null ? null : (
          <p className="pp-answer">
            {sought ? (
              <span>
                <Text of={sought} /> =
              </span>
            ) : (
              'Answer:'
            )}
            <i />
          </p>
        )}
      </>
    );
  if (list)
    return Array.from({ length: list }, (_, n) => (
      <div key={n} className="pp-thing">
        <span>{n + 1}.</span>
        <div>
          <Lines count={lines} />
        </div>
      </div>
    ));
  return <Lines count={lines} />;
}

function Question({ question, number, young }) {
  const room = roomFor(question, young);
  return (
    <div className="pp-q">
      <span className="pp-no">{number}</span>
      <div className="pp-ask" dir={directionOf(question.text)}>
        <Text of={room.after ? withoutGap(question.text) : question.text} />
        {room.after ? <span className="pp-box" /> : null}
      </div>
      <span className="pp-worth">{marksWords(question.marks)}</span>
      <div className="pp-room">
        <Room room={room} options={question.options} />
      </div>
    </div>
  );
}

/** The child's paper. `activity` is the test as it was made. */
export function testPaper({ activity, child }) {
  const { questions } = activity.result;
  const name = isolated(child.displayName);
  const young = isYoung(child.gradeLevel);
  const topic = topicOf(activity.title);
  const about = topic ? ` about ${inSentence(topic)}` : '';
  const how = young
    ? `Read the questions to ${name}. ${name} writes or ticks the answer.`
    : 'Tick or write your answers here. Or use any paper: write the number, then the answer.';
  const blocks = questions.map((question, n) => ({
    el: <Question question={question} number={n + 1} young={young} />,
    keep: n === questions.length - 1, // the last words never stand alone on a page
  }));
  return {
    file: fileName(child.displayName, 'test', inSentence(topic), activity.createdAt),
    corner: [name, child.gradeLevel].filter(Boolean).join(' · '),
    foot: footOf(activity, child.displayName),
    big: hasBigLetters(child),
    blocks: [
      {
        el: (
          <>
            <div className="pp-start">
              <div>
                <h1 dir="auto">{young && topic ? topic : `A ${TEST.word}${about}`}</h1>
                <p>
                  {counted(questions)}
                  {noMinutes(child) ? '' : ` · ${timeWords(questions)}`}
                </p>
              </div>
              <div className="pp-marks">/ {allMarks(questions)}</div>
            </div>
            <p className="pp-how" data-grown-up={young ? '' : undefined}>
              {how}
            </p>
          </>
        ),
      },
      ...blocks,
      { el: <p className="pp-end">That’s the end. Well done!</p> },
    ],
  };
}

function Right({ question: { text, marks, options = [], correctIndex, answer, points = [] }, number }) {
  const option = options[correctIndex];
  return (
    <div className="pp-row">
      <span className="pp-no">{number}</span>
      <div>
        <small dir={directionOf(text)}>
          <Text of={text} />
        </small>
        <b>
          {option === undefined ? '' : `${LETTERS[correctIndex]}. `}
          <OwnWay of={option ?? answer} />
        </b>
        {marks > 1 ? (
          <span className="pp-points">
            {points.map((point) => (
              <span key={point}>
                1 mark: <OwnWay of={point} />
              </span>
            ))}
          </span>
        ) : null}
      </div>
      <span className="pp-worth">{marksWords(marks)}</span>
    </div>
  );
}

/** The parent's paper: the right answers, and what each mark is for. */
export function answersPaper({ activity, child }) {
  const { questions } = activity.result;
  const [what, whose] = footOf(activity, child.displayName);
  return {
    file: fileName(child.displayName, 'answers', inSentence(topicOf(activity.title)), activity.createdAt),
    corner: 'For grown-ups',
    foot: [`The answers · ${what.charAt(0).toLowerCase()}${what.slice(1)}`, whose],
    blocks: [
      {
        el: (
          <div className="pp-answers">
            <h1>The answers</h1>
            <p className="pp-warn">
              For grown-ups. Don’t show them to {isolated(child.displayName)} before the {TEST.word}.
            </p>
            <p>
              {what} · {counted(questions)} · {marksWords(allMarks(questions))}. Other right words count too.
            </p>
          </div>
        ),
      },
      ...questions.map((question, n) => ({ el: <Right question={question} number={n + 1} /> })),
    ],
  };
}
