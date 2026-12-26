// A test that's there to be done (Phase 1.71's follow-up, C7): on the screen or on paper, and for the parent the questions
// with their answers. Once it's begun, how far it is, and "End the test now": then its answers stay closed.
// Area: family

import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import PrintRounded from '@mui/icons-material/PrintRounded';
import { theirs } from '../familyWords';
import { useMaking, wishLike } from '../making';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import MadeFrom from '../ui/MadeFrom';
import { Choice, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import NameAndLabels from '../work/NameAndLabels';
import useOwnWords from '../work/useOwnWords';
import LastTime from './LastTime';
import { TEST } from './testName';
import { sizeWords, testOf } from './testWords';

export default function ReadyPage({ activity, questions, child, state, attempt, views, from, atComputer }) {
  const making = useMaking();
  const own = useOwnWords(activity);
  const name = isolated(child.displayName);
  const { begun, given } = attempt;

  // The questions take the place of a page that lies over the test's own one, so "Stop for now" is always one step.
  function onScreen() {
    attempt.onScreen();
    views.open('questions', { replace: Boolean(views.view) });
  }
  function onPaper() {
    attempt.onPaper();
    if (views.view === 'ready') views.back();
  }
  function end() {
    if (!given) {
      attempt.forget();
      return;
    }
    attempt.onScreen(); // after "Do it on paper", too
    views.open('hand-in', { replace: Boolean(views.view) });
  }

  return (
    <InnerPage from={from} backTo={views.view === 'again' ? views.own : undefined}>
      <Title key={begun} tab={TEST.name}>
        {begun ? testOf(name) : `${testOf(name)} is ready`}
      </Title>
      <p className="pa-lead">
        <span dir="auto">{own.name || activity.title}</span>
        <br />
        {begun ? `${given} of ${questions.length} done.` : sizeWords(questions, child)}
      </p>
      {begun ? null : <NameAndLabels {...own} />}
      <LastTime state={state} views={views} />
      <Choice
        first
        icon={EditNoteRounded}
        title={begun ? 'Go on' : 'Do it on the screen'}
        hint={atComputer ? `Press here, then it’s ${theirs(name)} turn` : `Press here, then give ${name} the phone`}
        onClick={onScreen}
        data-mst={begun ? 'test-go-on' : 'test-on-screen'}
      />
      <Choice
        icon={PrintRounded}
        title="Do it on paper"
        hint="Print it, or use any sheet of paper"
        onClick={onPaper}
        data-mst="test-on-paper"
      />
      {making.problem ? <Message>{making.problem}</Message> : null}
      <QuietLinks>
        {begun ? (
          <Quiet onClick={end} data-mst="test-end">
            End the {TEST.word} now
          </Quiet>
        ) : (
          <>
            <Quiet onClick={() => views.open('look')} data-mst="test-look">
              Look at the questions and answers
            </Quiet>
            <Quiet busy={making.busy} onClick={() => making.make(wishLike(activity))} data-mst="test-another">
              {making.busy ? 'One moment…' : 'Make another one like this'}
            </Quiet>
          </>
        )}
      </QuietLinks>
      <MadeFrom activity={activity} />
      <p className="pa-small pa-made-by">A computer (AI) made this. It can make mistakes.</p>
    </InnerPage>
  );
}
