// A quiz at its own address (Phase 1.71, design B7): one question after the other with its place kept on the server, then
// the result and what to do next. Practising the hard ones stays in this page, and isn't saved.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { queryClient } from '../../../services/queryCache';
import useAskLink from '../ask/useAskLink';
import { familyApi } from '../familyApi';
import { useMaking, wish } from '../making';
import { parentKeys } from '../parentApi';
import { materialsOf } from '../photo/fileWords';
import { problemWords } from '../problemWords';
import useActivityProgress from '../useActivityProgress';
import useDialogParam, { useOpenDialog } from '../useDialogParam';
import ResultPaperPage from '../paper/ResultPaper';
import { sheetOfQuiz } from '../paper/resultSheet';
import useShare from '../paper/useShare';
import { InnerPage } from '../ui/Frame';
import { Button, Shape, Title } from '../ui/parts';
import QuestionView from './QuestionView';
import ResultView, { PracticeEnd } from './ResultView';
import {
  begunWords,
  explainWords,
  freshDraft,
  furtherQuiz,
  harderWish,
  lastResult,
  missedQuestions,
  resultView,
  screenOf,
  shownAttempt,
  triesOf,
} from './quizRules';

const CHANGED = ['activity', 'home', 'work', 'activities']; // by a new try, as the key's fifth part

export default function QuizPage(props) {
  const [take, setTake] = useState(0); // "Try again" after the place couldn't be loaded starts the quiz's page afresh
  return <Quiz key={take} {...props} onReload={() => setTake((n) => n + 1)} />;
}

const Loading = ({ from }) => (
  <InnerPage from={from}>
    <Shape />
  </InnerPage>
);

const CantShow = ({ from, onRetry }) => (
  <InnerPage from={from}>
    <Title>We can’t show this just now.</Title>
    <p className="pa-lead">Everything is safe.</p>
    <Button onClick={onRetry}>Try again</Button>
  </InnerPage>
);

function Quiz({ activity, child, refetch, failed, onReload }) {
  const userId = useAuth().user?.id;
  const { state } = useLocation();
  const from = state?.from === 'work' ? 'work' : 'home';
  const name = child.displayName;
  const questions = activity.result?.questions ?? [];
  // The parent's and the child's phone may both be on it: the further one goes on, without a word.
  const saved = useActivityProgress(activity, freshDraft(false, crypto.randomUUID()), { further: furtherQuiz });
  const draft = saved.value;
  const [justDone, setJustDone] = useState(null); // the try finished in this visit, so "Do it again" isn't offered
  const recorded = triesOf(activity, justDone);
  // What opens over the result has its own history entry, so that Back ends it. The list lies one step further below then.
  const openDialog = useOpenDialog();
  const openOver = (dialog) => openDialog(dialog, { listBelow: state?.listBelow && Number(state.listBelow) + 1 });
  // Practising that's left from before a reload has nothing to show.
  const [practising, , closePractice] = useDialogParam('missed');
  const [run, setRun] = useState(null);
  const leftOver = useRef(practising);
  useEffect(() => {
    if (!leftOver.current) return;
    leftOver.current = false;
    closePractice();
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const making = useMaking();
  const askLink = useAskLink(child.id);
  const share = useShare();
  // The questions of a quiz that's done again. Their address goes with the try, also when the other phone finished it.
  const [again, , closeAgain] = useDialogParam('again');
  const isOver = again && saved.ready && !draft.practising;
  const wasOver = useRef(false);
  useEffect(() => {
    if (isOver && !wasOver.current) closeAgain();
    wasOver.current = isOver;
  });

  async function finish() {
    const open = questions.findIndex((question) => draft.answers[question.id] === undefined);
    if (open >= 0) return saved.update({ index: open });
    if (busy) return;
    setBusy(true);
    setProblem('');
    const id = draft.attemptId;
    try {
      setJustDone(await familyApi.saveAttempt(child.id, activity.id, id, draft.answers));
      void queryClient.invalidateQueries({
        queryKey: parentKeys.child(userId, child.id),
        predicate: ({ queryKey }) => CHANGED.includes(queryKey[4]),
      });
      saved.update({ ...freshDraft(false, crypto.randomUUID()), finishedAttempt: id });
      window.scrollTo(0, 0);
    } catch (error) {
      setProblem(problemWords(error));
    } finally {
      setBusy(false);
    }
  }

  // The new result comes to the place this one has now: it starts at its top, not where this one was left.
  function toQuestions() {
    window.scrollTo(0, 0);
    openOver('again');
  }
  function onAgain() {
    saved.update(freshDraft(true, crypto.randomUUID()));
    toQuestions();
  }

  const screen = saved.ready ? screenOf({ draft, recorded, practising, run, again }) : '';
  // Finished on the other phone, and the result isn't here yet: ask for it again.
  useEffect(() => {
    if (screen === 'saving') void refetch();
  }, [screen, refetch]);

  if (saved.error && !saved.ready) return <CantShow from={from} onRetry={onReload} />;
  if (!questions.length || (screen === 'saving' && failed)) return <CantShow from={from} onRetry={() => refetch()} />;
  if (!saved.ready || screen === 'saving') return <Loading from={from} />;
  if (screen === 'practised')
    return <PracticeEnd run={run} name={name} childId={child.id} from={from} onBack={closePractice} />;
  if (screen === 'result') {
    const attempt = shownAttempt(recorded, draft);
    if (share.isOpen)
      return <ResultPaperPage sheet={sheetOfQuiz({ activity, attempt, child })} child={child} backTo={share.backTo} />;
    const before = lastResult(recorded, attempt, activity.before);
    const words = explainWords({ title: activity.title, missed: missedQuestions(questions, attempt), name });
    const begun = begunWords({ draft, questions, name });
    return (
      <ResultView
        activity={activity}
        title={activity.title}
        questions={questions}
        attempt={attempt}
        view={resultView({ attempt, before })}
        name={name}
        childId={child.id}
        from={from}
        end={share.button}
        explain={askLink(words, materialsOf(activity))}
        onPractise={(missed) => {
          setRun({ questions: missed, draft: { answers: {}, checked: {}, index: 0 }, done: false });
          openOver('missed');
        }}
        onHarder={() => making.make(wish(harderWish(activity)))}
        onAgain={begun || justDone ? null : onAgain}
        begun={begun}
        onGoOn={toQuestions}
        making={making.busy}
        problem={making.problem}
      />
    );
  }
  if (screen === 'practising')
    return (
      <QuestionView
        key="practising"
        questions={run.questions}
        draft={run.draft}
        update={(patch) => setRun((current) => ({ ...current, draft: { ...current.draft, ...patch } }))}
        onResult={() => setRun((current) => ({ ...current, done: true }))}
        name={name}
        from={from}
      />
    );
  // Two phones that can't be joined is the one thing to press for; a save that failed is only said.
  const trouble = saved.conflict
    ? { words: saved.error, action: ['Load the latest', saved.reload] }
    : problem || saved.error
      ? { words: problem || saved.error }
      : null;
  return (
    <QuestionView
      key="quiz"
      questions={questions}
      draft={draft}
      update={saved.update}
      onResult={finish}
      name={name}
      from={from}
      busy={busy}
      problem={trouble}
    />
  );
}
