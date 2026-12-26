// A child's test at its own address (Phase 1.71's follow-up, C7): this page knows where the test is, and shows the page that
// belongs there: ready, the questions, handing in, the marking, the marks.
// Area: family

import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import useMediaQuery from '@mui/material/useMediaQuery';
import useChatAddress from '../chat/useChatAddress';
import { rememberOpened } from '../newMarks';
import ShareButton from '../paper/ShareButton';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import SeriousAnswer from '../ui/SeriousAnswer';
import { Button, Quiet, Shape, Title } from '../ui/parts';
import { FailedPage, MarksPage, WaitingPage } from './AfterPages';
import HandInPage from './HandInPage';
import LacksPage from './LacksPage';
import LookPage from './LookPage';
import PaperPage from './PaperPage';
import { AnswersPage, PrintPage, SharedResult } from './PrintPages';
import QuestionPage from './QuestionPage';
import QuietResult from './QuietResult';
import ReadyPage from './ReadyPage';
import SheetPage from './SheetPage';
import { testApi } from './testApi';
import { lastStage, stageOf } from './testRules';
import TestResult from './TestResult';
import { backToTest } from './testWords';
import useTest from './useTest';
import useTry from './useTry';
import useViews from './useViews';

// Both stand over a new try, too, as "Last time": there `back` leads to the try, and nothing begins or hands in another.
const Result = ({ views, back, ...rest }) => (
  <TestResult
    {...rest}
    back={back}
    closed={views.closed}
    onAgain={back ? null : () => views.open('again')}
    share={views.closed ? null : <ShareButton onClick={() => views.open('share')} />}
  />
);
const Serious = ({ state, from, back, views, onMarkNow }) => (
  <InnerPage from={from} {...back}>
    <SeriousAnswer kind={state.result ? 'marked' : 'marking'} text={state.marking.explanation}>
      {state.result ? (
        <Quiet onClick={() => views.open('see-marks')} data-mst="test-see-marks">
          See the marks
        </Quiet>
      ) : back ? null : (
        <Quiet onClick={onMarkNow} data-mst="test-mark-now">
          Mark it now
        </Quiet>
      )}
    </SeriousAnswer>
  </InnerPage>
);

// The test's own page by where it is (stageOf), and the ones that open over it (viewOver).
const PAGES = {
  ready: ReadyPage,
  begun: ReadyPage,
  again: ReadyPage,
  questions: QuestionPage,
  gap: QuestionPage,
  'hand-in': HandInPage,
  look: LookPage,
  answers: AnswersPage,
  paper: PaperPage,
  sheet: SheetPage,
  print: PrintPage,
  share: SharedResult,
  handing: WaitingPage,
  marking: WaitingPage,
  lacks: LacksPage,
  failed: FailedPage,
  marks: MarksPage,
  serious: Serious,
  'serious-marks': Serious,
  'see-marks': QuietResult,
  result: Result,
};

export default function TestPage({ activity, child }) {
  const { data: state, error, refetch, before, take, userId } = useTest(child, activity.id);
  if (state) return <Test {...{ activity, child, state, before, take, userId }} />;
  return (
    <InnerPage>
      {error ? (
        <>
          <Title>We can’t show this just now</Title>
          <p className="pa-lead">Everything is safe.</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </>
      ) : (
        <Shape />
      )}
    </InnerPage>
  );
}

function Test({ activity, child, state, before, take, userId }) {
  const from = useLocation().state?.from === 'work' ? 'work' : 'home';
  const { questions } = activity.result;
  const attempt = useTry({ childId: child.id, testId: activity.id, userId, state, take });
  const [childHere, setChildHere] = useState(false); // "I'm done" was pressed in this visit
  const markingId = state.marking?.id;
  const [shown, setShown] = useState(''); // the marking whose marks "Show the marks" has opened
  const [asked, setAsked] = useState(false); // "Mark it now" was pressed, and its marks aren't here yet
  const stage = stageOf(state, {
    begun: attempt.begun,
    paper: attempt.way === 'paper',
    handing: attempt.handing,
    closed: !asked && ![before, shown].includes(markingId),
  });
  const last = lastStage(state, stage);
  const views = useViews(stage, attempt.begun, last);
  useChatAddress({ isShut: stage !== 'result' && !views.view }); // the chat beside the result before this try
  const isLast = views.view === 'last';
  const back = isLast ? { backTo: views.own, backWords: backToTest(isolated(child.displayName)) } : null;
  const [toPhotos, setToPhotos] = useState(stage === 'paper'); // on paper, who comes back brings the photos
  const atComputer = useMediaQuery('(min-width: 900px)', { noSsr: true }); // the menu stands at the side: no phone to hand over
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);
  useLayoutEffect(() => {
    if (!asked || stage !== 'serious-marks') return;
    setAsked(false);
    setShown(markingId);
    views.open('see-marks'); // over the page with the numbers, where "Back" leads
  }, [asked, stage, markingId, views]);
  const isSeen = isLast || ['result', 'serious', 'serious-marks'].includes(stage);
  useEffect(() => {
    if (isSeen) rememberOpened(userId, child.id, markingId); // no longer "New", and Home's card goes
  }, [isSeen, userId, child.id, markingId]);

  function handIn(what, byChild = false) {
    setChildHere(byChild);
    attempt.handIn(what);
  }
  const onDone = () => (attempt.given ? handIn({}, true) : attempt.forget());
  const onRetry = () => handIn({ photos: state.marking.photos });
  function onMarkNow() {
    setAsked(true);
    handIn({ photos: state.marking.photos, anyway: true });
  }
  const onPhotosNext = () => setToPhotos(true);
  const onPrint = () => views.open('print');
  const onShow = () => setShown(markingId);
  const onWord = (question, marks) => testApi.count(child.id, activity.id, markingId, question, marks);

  const Page = PAGES[isLast ? last : views.view || stage];
  return (
    <Page
      {...{ activity, questions, child, state, attempt, views, from, back, childHere, toPhotos, atComputer }}
      {...{ onPrint, onPhotosNext, onPhotos: handIn, onDone, onRetry, onMarkNow, onShow, onWord, take }}
    />
  );
}
