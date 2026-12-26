// Whatever was made for a child, at the one address it keeps (Phase 1.71, design B5 to B8): the page that waits while it's
// being made, the page that says it didn't work, and then the thing itself, by its kind.
// Area: family

import { Suspense, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { lazyPage } from '../../../services/pageViews';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { isRunning } from '../familyWords';
import { thingPath } from '../making';
import { rememberOpened } from '../newMarks';
import { HELPS_AT_MOST, HELPS_EVERY } from '../quiz/quizRules';
import { useFamily } from '../useFamily';
import { InnerPage } from '../ui/Frame';
import SeriousAnswer from '../ui/SeriousAnswer';
import { Button, Shape, Title } from '../ui/parts';
import NotReady from './NotReady';
import { endWords } from './waiting';

const KINDS = {
  check: lazyPage(() => import('./CheckPage')),
  quiz: lazyPage(() => import('../quiz/QuizPage')),
  test: lazyPage(() => import('../test/TestPage')),
  flashcards: lazyPage(() => import('../things/CardsPage')),
  story: lazyPage(() => import('../things/StoryPage')),
  mindmap: lazyPage(() => import('../things/MapPage')),
  learn: lazyPage(() => import('../things/ExplanationPage')),
};
const LOOK_AGAIN = 1000; // ms between two looks while it's being made: most things take seconds

const NotHere = () => (
  <InnerPage>
    <Title>We can’t find this page</Title>
    <Button to="/family">Home</Button>
  </InnerPage>
);

export default function ActivityPage() {
  const { activity_id: id } = useParams();
  return <Thing key={id} id={id} />;
}

function Thing({ id }) {
  const { child, announce } = useFamily();
  const userId = useAuth().user?.id;
  const { state } = useLocation();
  const [gaveUp, setGaveUp] = useState(false); // on a quiz's helps 2 and 3
  const {
    data: activity,
    error,
    refetch,
  } = useQuery({
    queryKey: familyKeys.activity(sessionGeneration(), userId, child.id, id),
    queryFn: ({ signal }) => familyApi.activity(child.id, id, { signal }),
    refetchInterval: (query) => {
      if (isRunning(query.state.data)) return LOOK_AGAIN;
      return query.state.data?.helpsComing && !gaveUp ? HELPS_EVERY : false;
    },
    retry: (count, failure) => ![403, 404].includes(failure?.response?.status) && count < 2,
  });
  // A quiz's helps 2 and 3 come after it: a minute from when this page first saw them on their way, then no more.
  const helpsComing = Boolean(activity?.helpsComing) && !gaveUp;
  useEffect(() => {
    if (!helpsComing) return undefined;
    const minute = setTimeout(() => setGaveUp(true), HELPS_AT_MOST);
    return () => clearTimeout(minute);
  }, [helpsComing]);
  const ready = activity?.status === 'completed';
  useEffect(() => {
    if (ready) rememberOpened(userId, child.id, id); // it's no longer "New", and Home doesn't offer it as ready
  }, [ready, userId, child.id, id]);
  const kind = activity?.kind;
  useEffect(() => {
    KINDS[kind]?.preload?.(); // so the result takes the waiting page's place without a blink
  }, [kind]);
  const waited = useRef(false);
  useEffect(() => {
    // The page waited while the parent looked, and now it's over: a screen reader hears it (design B5).
    if (waited.current && !isRunning(activity)) announce(endWords(activity, child.displayName));
    waited.current = isRunning(activity);
  }, [activity, announce, child.displayName]);

  // Somebody else's, taken away, or a kind this app doesn't know.
  if ([403, 404].includes(error?.response?.status) || (ready && !KINDS[kind])) return <NotHere />;
  if (!activity && error)
    return (
      <InnerPage>
        <Title>We can’t show this just now</Title>
        <p className="pa-lead">Everything is safe.</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </InnerPage>
    );
  if (!activity)
    return (
      <InnerPage>
        <Shape />
      </InnerPage>
    );
  // Checked again since: only the newer one stands in the list, and the older one's address opens it (design K17).
  if (activity.newer) return <Navigate to={thingPath(child.id, kind, activity.newer)} state={state} replace />;
  // A child's own words ask for help: this page and nothing else, for every kind (design B6).
  if (activity.serious)
    return (
      <InnerPage>
        <SeriousAnswer kind={activity.kind} text={activity.result?.explanation} />
      </InnerPage>
    );
  const Page = ready ? KINDS[kind] : NotReady;
  const meanwhile = (
    <InnerPage>
      <Shape />
    </InnerPage>
  );
  return (
    <Suspense fallback={meanwhile}>
      <Page activity={activity} child={child} refetch={refetch} failed={Boolean(error)} helpsComing={helpsComing} />
    </Suspense>
  );
}
