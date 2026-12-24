// "Share or print" on the result of a quiz and of homework (Phase 1.71's follow-up, C9): the button, and whether the page
// with the paper is open. It has its own step in the browser's history, so Back leads to the result again.
// Area: family

import { useLocation } from 'react-router-dom';
import { openAt, useOpenDialog } from '../useDialogParam';
import ShareButton from './ShareButton';

export default function useShare() {
  const location = useLocation();
  const show = useOpenDialog();
  return {
    isOpen: openAt(location, 'share'),
    button: <ShareButton onClick={() => show('share', { listBelow: 1 })} />, // the page's arrow goes one step back
    backTo: location.pathname,
  };
}
