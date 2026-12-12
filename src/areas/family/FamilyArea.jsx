// The frame of every parent-mode address (Phase 1.37, S2.3a): the calm parent space, "Start Parent mode" while that
// mode is off, the per-tab memory of the current child and the last page, and the pages' loading screen.
// Area: family

import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import TermsGate from '../settings/TermsGate';
import FamilyLoading from './FamilyLoading';
import StartParentMode from './StartParentMode';
import { rememberPage } from './familyMemory';
import './family.css';

/** The parent space: its own calm, solid look (scoped by <html data-space="family">, so dialogs and menus follow). */
function useFamilySpace() {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-space', 'family');
    // only its own value: the teacher shell may have set "org" for the page the teacher is returning to (Phase 1.61)
    return () => {
      if (root.getAttribute('data-space') === 'family') root.removeAttribute('data-space');
    };
  }, []);
}

export default function FamilyArea() {
  useFamilySpace();
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  useEffect(() => rememberPage(user?.id, pathname, search), [user?.id, pathname, search]);
  if (!hasMode(user, 'parent')) return <StartParentMode />;
  return (
    <>
      <Suspense fallback={<FamilyLoading />}>
        <Outlet />
      </Suspense>
      {/* The terms dialog, the same words as for a teacher (Phase 1.53, design §0): it shows only after launch. */}
      <TermsGate />
    </>
  );
}
