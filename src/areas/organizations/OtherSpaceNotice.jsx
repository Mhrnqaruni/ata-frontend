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

/** One sentence with its button at the top of a page; on a phone it stands under the words. `button`: its props, `as` another kind. */
export function SpaceNotice({ button: { as: Press = Button, ...button }, children, ...alert }) {
  return (
    <Alert
      action={<Press color="inherit" size="small" variant="outlined" {...button} />}
      className="mst-other-space"
      severity="info"
      {...alert}
    >
      {children}
    </Alert>
  );
}

/** `otherwise`: what stands here when the page's own item needs no notice. */
export default function OtherSpaceNotice({ otherwise = null }) {
  const shell = useSpace();
  const item = useSyncExternalStore(subscribeItem, currentItem);
  const { pathname } = useLocation();
  const { showSnackbar } = useSnackbar();
  if (!shell || !item || item.pathname !== pathname) return otherwise;
  const { space, organization, personalId, switchSpace } = shell;
  const notice = noticeFor(item, { here: space.id ?? personalId, organization, personalId });
  if (!notice) return otherwise;
  const change = () =>
    switchSpace(notice.switchTo, { reopen: true }).catch(() => showSnackbar(SPACES.switchFailed, 'error'));
  return (
    <SpaceNotice
      button={{ children: notice.button, 'data-mst': 'switch-to-item-space', onClick: change }}
      data-mst="other-space-notice"
    >
      {notice.text}
    </SpaceNotice>
  );
}
