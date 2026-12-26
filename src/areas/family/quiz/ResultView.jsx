// A quiz's result (Phase 1.71, design B7 and C7): the head that every result has, the words to say, one next step, and
// every question on a card (Segments). After practising the hard ones there's a shorter end, which isn't saved.
// Area: family

import useAskAbout from '../chat/useAskAbout';
import { familyPath } from '../familyPaths';
import Head from '../result/Head';
import Segments from '../result/Segments';
import { AskAll, Tools } from '../result/pieces';
import Explained from '../ui/Explained';
import { InnerPage } from '../ui/Frame';
import MadeFrom from '../ui/MadeFrom';
import Say from '../ui/Say';
import { Button, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import NameAndLabels from '../work/NameAndLabels';
import useOwnWords from '../work/useOwnWords';
import { missedQuestions, practiceEnd, practiseWords, rowsOf } from './quizRules';

const SAY = {
  all: 'Well done! Which one was the hardest?',
  good: 'Well done! Which one was the hardest?',
  hard: 'This one is tricky. Let’s look at it together.',
};

/**
 * `view` is resultView()'s, `title` the quiz's own. `explain` is what "another way" asks the chat; `onHarder` makes harder ones,
 * with `making` and `problem`; `onAgain` is offered when the quiz was opened again later. `begun`, begunWords()'s, says that
 * a new try is under way: then going on with it (`onGoOn`) is the one next step. `share` is the button "Share or print".
 */
export default function ResultView({
  activity,
  title,
  questions,
  attempt,
  view,
  child,
  from,
  share,
  explain,
  onPractise,
  onHarder,
  onAgain,
  begun = '',
  onGoOn,
  making,
  problem,
}) {
  const { id: childId, displayName: name } = child;
  const missed = missedQuestions(questions, attempt);
  const rows = rowsOf({ questions, attempt }, name);
  const { askAbout, askWith, onAway, chat } = useAskAbout({
    child,
    kind: 'quiz',
    title,
    activity,
    rows,
    of: attempt.id,
    isShut: begun !== '',
  });
  const own = useOwnWords(activity);
  return (
    <InnerPage from={from} foot={chat}>
      <Head
        percent={view.percent}
        title={view.title}
        tab="Quiz"
        lines={[view.number]}
        about={{ kind: 'quiz', title, ownName: own.name, at: attempt.createdAt }}
      >
        <NameAndLabels {...own} />
      </Head>
      {begun || view.lead ? <p className="pa-lead">{begun || view.lead}</p> : null}
      <Tools share={share} />
      <Say name={name} lines={[SAY[view.tone]]} />
      {problem ? <Message>{problem}</Message> : null}
      {begun ? (
        <Button onClick={onGoOn} data-mst="quiz-go-on">
          Go on with the quiz
        </Button>
      ) : view.tone === 'hard' ? (
        <Button {...askWith(explain)} data-mst="quiz-explain">
          See another way to explain it
        </Button>
      ) : view.tone === 'all' ? (
        <Button busy={making} onClick={onHarder} data-mst="quiz-harder">
          Try something a bit harder
        </Button>
      ) : missed.length ? (
        <Button onClick={() => onPractise(missed)} data-mst="quiz-practise-missed">
          {practiseWords(missed.length)}
        </Button>
      ) : null}
      <AskAll kind="quiz" ask={askAbout()} />
      <Segments
        onAway={onAway}
        rows={rows.map((row, place) => ({
          ...row,
          inside: row.say ? (
            <Say name={name}>
              <Explained text={row.say} />
            </Say>
          ) : null,
          ask: askAbout(place),
        }))}
      />
      <QuietLinks>
        {onAgain ? (
          <Quiet onClick={onAgain} data-mst="quiz-again">
            Do it again
          </Quiet>
        ) : null}
        <Quiet to={familyPath(childId)} data-mst="quiz-enough">
          That’s enough for today
        </Quiet>
      </QuietLinks>
      <MadeFrom activity={activity} />
      <p className="pa-small pa-made-by">A computer (AI) made this. It can make mistakes.</p>
    </InnerPage>
  );
}

/** The end of practising the missed ones: how it went, and the two ways on. */
export function PracticeEnd({ run, name, childId, from, onBack }) {
  return (
    <InnerPage from={from}>
      <Title tab="Quiz">{practiceEnd(run)}</Title>
      <Say name={name} lines={['Well done for trying again!']} />
      <Button to={familyPath(childId)} data-mst="quiz-enough">
        That’s enough for today
      </Button>
      <QuietLinks>
        <Quiet onClick={onBack} data-mst="quiz-to-result">
          Back to the result
        </Quiet>
      </QuietLinks>
    </InnerPage>
  );
}
