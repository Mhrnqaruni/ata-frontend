// Where the window that moves a teacher's work stands: once, in the shell (Phase 1.58). Any page opens it with openMove() or
// openTakeBack(); it stays open while the page behind it changes. Its code comes with the offer or the first opening.
// Area: space_moves

import { Suspense, useEffect, useState } from 'react';
import { useSnackbar } from '../../hooks/useSnackbar';
import { lazyPage } from '../../services/pageViews';
import { useSpace } from '../organizations/SpaceProvider';

const OPEN = 'mst-open-move';
export const MoveDialog = lazyPage(() => import('./MoveDialog'));

const open = (detail) => window.dispatchEvent(new CustomEvent(OPEN, { detail }));

/** Opens the window: bring everything into the teacher's organisation. */
export const openMove = () => open({ direction: 'bring' });
/** The other way round: `place` ({ id, name, membership }) has the work, and `bringingId` says that only this bringing goes back. */
export const openTakeBack = (place, bringingId) => open({ direction: 'take_back', organization: place, bringingId });

export default function MoveHost() {
  const { organization } = useSpace();
  const { hideSnackbar } = useSnackbar();
  const [opened, setOpened] = useState(null); // stays when they're removed meanwhile, so the window can say it
  useEffect(() => {
    const show = ({ detail }) => {
      hideSnackbar();
      setOpened({ organization, ...detail });
    };
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, [organization, hideSnackbar]);
  if (!opened) return null;
  return (
    <Suspense fallback={null}>
      <MoveDialog {...opened} onClose={() => setOpened(null)} />
    </Suspense>
  );
}
