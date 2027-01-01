// Round every page of the school side: its space, its look, the menu, and the three dialogs that any page may need. A file of
// its own (Phase 1.71), so a parent's or a pupil's first page doesn't wait for it; App.jsx asks for it early.
// Area: platform

import { Suspense, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Box } from '@mui/material';
import OrgTheme from '../../areas/organizations/OrgTheme';
import { SpacePage, SpaceProvider } from '../../areas/organizations/SpaceProvider';
import LimitDialogHost from '../../areas/settings/LimitDialogHost';
import TermsGate from '../../areas/settings/TermsGate';
import MoveHost from '../../areas/space_moves/MoveHost';
import WorkLine from '../../areas/space_moves/WorkLine';
import { useAuth } from '../../hooks/useAuth';
import { preloadNext, preloadWhenIdle } from '../../services/preloadPages';
import { rememberSide } from '../../services/sides';
import Layout from './Layout';

/**
 * `menu`: the menu's own pages, whose code loads once the open page stands. `ahead`: the pages whose code loads while
 * the browser is idle. The stops run when the shell goes, at sign-out (#452).
 */
export default function TeacherShell({ menu, ahead }) {
  useEffect(() => {
    return preloadNext(menu);
  }, [menu]);
  useEffect(() => {
    return preloadWhenIdle(ahead);
  }, [ahead]);
  const { user } = useAuth();
  useEffect(() => {
    // the app opens the side used last (Phase 1.71, D6)
    rememberSide('teacher', user.id);
  }, [user.id]);
  return (
    <SpaceProvider>
      <OrgTheme>
        <Layout>
          <Suspense
            fallback={
              <Box role="status" sx={{ py: 3 }}>
                Loading page…
              </Box>
            }
          >
            <SpacePage line={<WorkLine />}>
              <Outlet />
            </SpacePage>
          </Suspense>
        </Layout>
        <LimitDialogHost />
        <MoveHost />
        <TermsGate />
      </OrgTheme>
    </SpaceProvider>
  );
}
