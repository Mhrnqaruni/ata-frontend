// What came out of a child's test (Phase 1.71's follow-up, C7): the head, the answers that wait for the parent's word, what
// the child can do and what to practise, one next step, and every question. What shows when is in resultRules.js.
// Area: family

import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import useAskAbout from '../chat/useAskAbout';
import { familyPath } from '../familyPaths';
import { chosenFrom } from '../library/libraryRules';
import { useMaking, wish, wishLike } from '../making';
import { explainWords } from '../quiz/quizRules';
import Head from '../result/Head';
import { AskAll, Cards, SayLines, Tools } from '../result/pieces';
import useWord from '../result/useWord';
import { InnerPage } from '../ui/Frame';
import MadeFrom from '../ui/MadeFrom';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { Button, Message, Quiet, QuietLinks, Row, Rows } from '../ui/parts';
import Sign from '../ui/Sign';
import NameAndLabels from '../work/NameAndLabels';
import useOwnWords from '../work/useOwnWords';
import { Facts } from '../work/WorkRows';
import ResultDecide from './ResultDecide';
import ResultQuestions from './ResultQuestions';
import { askedOf, testView } from './resultRules';
import { TEST } from './testName';
import './testResult.css';

/** The first answer that waits for the parent; the next one takes its place. */
function NotSure({ row, place, of, ...rest }) {
  const heading = useRef(null);
  const shown = useRef(row.id);
  useEffect(() => {
    if (shown.current !== row.id) heading.current.focus();
    shown.current = row.id;
  }, [row.id]);
  return (
    <section className="pa-card tr-unsure">
      <div className="tr-unsure-top">
        <h2 ref={heading} tabIndex={-1} className="pa-h2">
          Please look at number {row.number}
        </h2>
        {of > 1 ? (
          <span className="pa-small">
            {place} of {of}
          </span>
        ) : null}
      </div>
      <p>We’re not sure about this one. It isn’t counted yet.</p>
      <p dir={directionOf(row.question)}>
        <b>
          <Words text={row.question} />
        </b>
      </p>
      <ResultDecide row={row} {...rest} />
    </section>
  );
}

/** "How each chapter went" (design C12): a press leads to "Practise" with that chapter chosen. */
function EachChapter({ rows, childId }) {
  if (!rows.length) return null;
  const word = rows.every(({ chapter }) => chapter.kind === 'topics') ? 'topic' : 'chapter';
  return (
    <>
      <h2 className="pa-h2">How each {word} went</h2>
      <Rows>
        {rows.map(({ chapter, title, percent, ...facts }) => (
          <Row
            key={chapter.id}
            lead={<Sign percent={percent} kind="test" />}
            title={title}
            small={<Facts {...facts} />}
            to={familyPath(childId, 'practise')}
            state={{ chapters: [chosenFrom(chapter)] }}
            data-mst="test-chapter"
          />
        ))}
      </Rows>
    </>
  );
}

/** The blue button, by what came out. `askWith` is useAskAbout()'s. */
function Next({ view, child, making, askWith }) {
  const explain = askWith(
    explainWords({
      title: view.practise.focus ? (view.cards.find(({ kind }) => kind === 'more')?.topic ?? '') : '',
      missed: view.lost.map(({ question }) => ({ text: question })),
      name: child.displayName,
    })
  );
  const press = (words, what, name) => (
    <Button busy={making.busy} onClick={() => making.make(wish(what))} data-mst={name}>
      {words}
    </Button>
  );
  return (
    <>
      {view.next === 'practise' ? press('Practise what was hard', view.practise, 'test-practise') : null}
      {view.next === 'harder' ? press('Try something a bit harder', view.harder, 'test-harder') : null}
      {view.next === 'explain' && explain ? (
        <Button {...explain} data-mst="test-explain">
          Show me how to explain it
        </Button>
      ) : null}
    </>
  );
}

/**
 * `onWord(question, marks)` sends the parent's word on one question: a number, 'out', or null to take it back; `take()`
 * shows the state that comes back. `onAgain()` begins a new try; while one is under way there's none, and `back` is the
 * arrow to it ({ backTo, backWords }). `closed`: the right answers aren't shown just now, nor told by the chat. `share` is
 * the button "Share or print".
 */
export default function TestResult({ state, child, onWord, take, onAgain, back = null, closed = false, share = null }) {
  const from = useLocation().state?.from === 'work' ? 'work' : 'home';
  const name = child.displayName;
  const { test, marking, result } = state;
  const view = testView(state, name);
  const { say, wordOf } = useWord(onWord, take, result);
  // The parent's word on a question, for its card and for an answer about it in the chat; null where there's nothing to say.
  function ownOf(place) {
    const { id, state, said, marks } = view.rows[place];
    if (state === 'all' && !said) return null;
    const onPress = () => say(id, said ? null : marks, document.getElementById(`tr-${id}`));
    return { said, onPress, ...wordOf(id) };
  }
  const { askAbout, askWith, onAway, chat } = useAskAbout({
    child,
    kind: TEST.word,
    title: test.title,
    activity: test,
    rows: view.rows.map(askedOf),
    ownOf,
    of: marking.id,
    isShut: closed,
  });
  const making = useMaking();
  const own = useOwnWords(test);
  const head = useRef(null);
  const [waiting] = view.open;
  const most = useRef(0); // how many waited, so that "2 of 3" keeps its 3
  most.current = Math.max(most.current, view.open.length);

  // The last one on top: its card goes, and the circle comes.
  async function decide(marks) {
    const last = view.open.length === 1;
    if (!(await say(waiting.id, marks)) || !last) return;
    window.scrollTo(0, 0);
    head.current?.querySelector('h1')?.focus({ preventScroll: true });
  }

  return (
    <InnerPage from={from} {...back} foot={chat}>
      <div ref={head}>
        <Head
          percent={view.percent}
          title={view.title}
          tab="The test’s result"
          lines={view.lines}
          about={{ kind: 'test', title: test.title, ownName: own.name, at: marking.createdAt }}
        >
          <NameAndLabels {...own} />
        </Head>
      </div>
      <Tools childId={child.id} photo={marking.photos[0]} more={marking.photos.slice(1)} share={share} />
      {waiting && !closed ? (
        <NotSure
          row={waiting}
          place={most.current - view.open.length + 1}
          of={most.current}
          name={name}
          onDecide={decide}
          {...wordOf(waiting.id)}
        />
      ) : null}
      <EachChapter rows={view.chapters} childId={child.id} />
      <Cards cards={view.cards} name={name} />
      {closed ? null : <SayLines lines={view.say} name={name} />}
      <Next {...{ view, child, making, askWith }} />
      <AskAll kind={TEST.word} ask={askAbout()} />
      {making.problem ? <Message>{making.problem}</Message> : null}
      <ResultQuestions
        rows={view.rows}
        child={child}
        closed={closed}
        {...{ askAbout, onAway, wordOf, ownOf }}
        onWord={say}
      />
      <QuietLinks>
        <Quiet busy={making.busy} onClick={() => making.make(wishLike(test))} data-mst="test-like-this">
          Make another one like this
        </Quiet>
        {onAgain ? (
          <Quiet onClick={onAgain} data-mst="test-again">
            Do this test again
          </Quiet>
        ) : null}
        <Quiet to={familyPath(child.id)} data-mst="test-enough">
          That’s enough for today
        </Quiet>
      </QuietLinks>
      <MadeFrom activity={test} />
      <p className="pa-small pa-made-by">A computer (AI) marked this, not a teacher. It can make mistakes.</p>
    </InnerPage>
  );
}
