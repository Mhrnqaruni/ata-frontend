// Around every signed-in parent page (Phase 1.71): loads the parent's children once, knows which child the page is about,
// remembers that child on this device, and shows the page's shape, "Try again" or "We can't find this page" until then.
// Area: family

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { currentChild } from '../familyMemory';
import { FamilyContext } from '../useFamily';
import { PlacePage } from '../ui/Frame';
import { Button, Shape, Title } from '../ui/parts';
import NoSuchPage from './NoSuchPage';

const NO_CHILDREN = [];
// Added to words said twice in a row, so the live region still changes and screen readers say them again.
const AGAIN = String.fromCharCode(160);

/** The parent's active children, from the cache that every parent page shares. */
export function useChildren() {
  const { user } = useAuth();
  return useQuery({
    queryKey: familyKeys.children(sessionGeneration(), user?.id),
    enabled: !!user?.id,
    queryFn: ({ signal }) => familyApi.children({ signal }),
    select: (rows) => rows.filter((row) => row.isActive !== false),
  });
}

const Loading = () => (
  <PlacePage place="home">
    <Shape />
  </PlacePage>
);

export default function ParentShell() {
  const { user } = useAuth();
  const { child_id: named } = useParams();
  const query = useChildren();
  const children = query.data ?? NO_CHILDREN;
  const child = named
    ? children.find((row) => row.id === named)
    : (children.find((row) => row.id === currentChild.read(user?.id)) ?? children[0]);
  const [said, setSaid] = useState('');
  const announce = useCallback((words) => setSaid((before) => (before === words ? words + AGAIN : words)), []);
  const childId = child?.id;
  useEffect(() => {
    currentChild.write(user?.id, childId);
  }, [user?.id, childId]);
  const family = useMemo(() => ({ child: child ?? null, children, announce }), [child, children, announce]);

  let page = (
    <Suspense fallback={<Loading />}>
      <Outlet />
    </Suspense>
  );
  if (query.isPending) page = <Loading />;
  else if (query.isError)
    page = (
      <PlacePage place="home">
        <Title>We can’t show this just now</Title>
        <p className="pa-lead">Everything is safe.</p>
        <Button onClick={() => query.refetch()}>Try again</Button>
      </PlacePage>
    );
  else if (named && !child) page = <NoSuchPage />;
  return (
    <FamilyContext.Provider value={family}>
      {page}
      <div className="pa-sr" role="status" aria-live="polite">
        {said}
      </div>
    </FamilyContext.Provider>
  );
}
