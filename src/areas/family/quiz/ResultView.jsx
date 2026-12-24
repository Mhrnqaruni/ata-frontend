// A quiz's result (Phase 1.71, design B7 and C7): the head that every result has, the words to say, one next step, and
// every question in rows that open. After practising the hard ones there's a shorter end, which isn't saved.
// Area: family

import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { familyPath } from '../familyPaths';
import { theirs } from '../familyWords';
import Head from '../result/Head';
import Explained from '../ui/Explained';
import { InnerPage } from '../ui/Frame';
import { directionOf, isolated } from '../ui/inSentence';
import MadeFrom from '../ui/MadeFrom';
import Say from '../ui/Say';
import Words from '../ui/Words';
import { Button, Mark, Message, Quiet, QuietLinks, Rows, Title } from '../ui/parts';
import { missedQuestions, practiceEnd, practiseWords } from './quizRules';

const SAY = {
  all: '“Well done! Which one was the hardest?”',
  good: '“Well done! Which one was the hardest?”',
  hard: '“This one is tricky. Let’s look at it together.”',
};

function Every({ questions, attempt, name }) {
  const child = isolated(name);
  return (
    <>
      <h2 className="pa-h2" style={{ marginTop: 12 }}>
        Every question
      </h2>
      <Rows>
        {questions.map((question, n) => {
          const answer = attempt.answers?.[question.id];
          const right = answer === question.correctIndex;
          return (
            <li key={question.id}>
              <details className="pa-more">
                <summary className="pa-task">
                  <span className="pa-task-top">
                    <b dir={directionOf(question.text)}>
                      {n + 1}. <Words text={question.text} />
                    </b>
                    <span className="pa-task-end">
                      <Mark kind={right ? 'right' : 'not'} />
                      <ExpandMoreRounded aria-hidden />
                    </span>
                  </span>
                </summary>
                <div className="pa-more-in">
                  <div className="pa-task-two">
                    <span>
                      <span className="pa-small">{theirs(child)} answer</span>
                      <b dir={directionOf(question.options[answer])}>
                        <Words text={question.options[answer] ?? '–'} />
                      </b>
                    </span>
                    {right ? null : (
                      <span>
                        <span className="pa-small">Right answer</span>
                        <b dir={directionOf(question.options[question.correctIndex])}>
                          <Words text={question.options[question.correctIndex]} />
                        </b>
                      </span>
                    )}
                  </div>
                  {question.explanation ? (
                    <Say name={name}>
                      <Explained text={question.explanation} />
                    </Say>
                  ) : null}
                </div>
              </details>
            </li>
          );
        })}
      </Rows>
    </>
  );
}

/**
 * `view` is resultView()'s, `title` the quiz's own. `explain` is where "another way" leads; `onHarder` makes harder ones,
 * with `making` and `problem`; `onAgain` is offered when the quiz was opened again later. `begun`, begunWords()'s, says that
 * a new try is under way: then going on with it (`onGoOn`) is the one next step. `end` stands at the top right.
 */
export default function ResultView({
  activity,
  title,
  questions,
  attempt,
  view,
  name,
  childId,
  from,
  end = null,
  explain,
  onPractise,
  onHarder,
  onAgain,
  begun = '',
  onGoOn,
  making,
  problem,
}) {
  const missed = missedQuestions(questions, attempt);
  return (
    <InnerPage from={from} end={end}>
      <Head
        percent={view.percent}
        title={view.title}
        tab="Quiz"
        lines={[view.number]}
        about={{ kind: 'quiz', title, at: attempt.createdAt }}
      />
      {begun || view.lead ? <p className="pa-lead">{begun || view.lead}</p> : null}
      <Say name={name} lines={[SAY[view.tone]]} />
      {problem ? <Message>{problem}</Message> : null}
      {begun ? (
        <Button onClick={onGoOn} data-mst="quiz-go-on">
          Go on with the quiz
        </Button>
      ) : view.tone === 'hard' ? (
        <Button {...explain} data-mst="quiz-explain">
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
      <Button second to={familyPath(childId)} data-mst="quiz-enough">
        That’s enough for today
      </Button>
      <Every questions={questions} attempt={attempt} name={name} />
      {onAgain ? (
        <QuietLinks>
          <Quiet onClick={onAgain} data-mst="quiz-again">
            Do it again
          </Quiet>
        </QuietLinks>
      ) : null}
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
      <Say name={name} lines={['“Well done for trying again!”']} />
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
