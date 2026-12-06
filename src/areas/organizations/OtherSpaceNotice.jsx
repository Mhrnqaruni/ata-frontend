// The notice on an item from the other space (design §3.1): "This quiz is in Personal." with "Switch to Personal", at the
// top of the page. Switching reopens the same page in its own space; the switcher never changes on its own.
// Area: organizations

import { useSyncExternalStore } from 'react';
import { Alert, Button } from '@mui/material';
import { useLocation } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { currentItem, noticeFor, subscribeItem } from './itemSpace';
import { useSpace } from './SpaceProvider';
import { SPACES } from './words';
import './spaces.css';

export default function OtherSpaceNotice() {
  const shell = useSpace();
  const item = useSyncExternalStore(subscribeItem, currentItem);
  const { pathname } = useLocation();
  const { showSnackbar } = useSnackbar();
  if (!shell || !item || item.pathname !== pathname) return null;
  const { space, organization, personalId, switchSpace } = shell;
  const notice = noticeFor(item, { here: space.id ?? personalId, organization, personalId });
  if (!notice) return null;
  const change = () =>
    switchSpace(notice.switchTo, { reopen: true }).catch(() => showSnackbar(SPACES.switchFailed, 'error'));
  return (
    <Alert
      action={
        <Button color="inherit" data-mst="switch-to-item-space" onClick={change} size="small" variant="outlined">
          {notice.button}
        </Button>
      }
      className="mst-other-space"
      data-mst="other-space-notice"
      severity="info"
    >
      {notice.text}
    </Alert>
  );
}
