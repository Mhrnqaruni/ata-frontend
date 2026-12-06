// The plan notice at the top of the teacher shell (Phase 1.53, design §3.9): one at a time, by priority, as an alert with one
// button and, when it can be put away, a close. The notices come in the shell's one plan read, so before launch there is none.
// Area: settings

import { useState } from 'react';
import { Alert, Button, IconButton } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { dismissNotice } from '../../services/plansService';
import { SPACES } from '../organizations/words';
import { useSpace } from '../organizations/SpaceProvider';
import { noticeTarget, pickNotice } from './notices';
import { usePlanMe } from './queries';
import './notice.css';

export default function NoticeBar() {
  const { me } = usePlanMe();
  const navigate = useNavigate();
  const shell = useSpace();
  const { showSnackbar } = useSnackbar();
  const [hidden, setHidden] = useState(() => new Set());
  const notice = pickNotice(me?.notices, hidden);
  if (!notice) return null;

  const target = noticeTarget(notice.action?.href);
  // A page opens in the app, "Switch to Personal" uses the space switcher's own call, and a link opens as a link.
  async function go() {
    if (target.to) return navigate(target.to);
    if (!target.space) return window.location.assign(target.link);
    try {
      await shell.switchSpace(null);
    } catch {
      showSnackbar(SPACES.switchFailed, 'error');
    }
  }
  // The notice goes at once; the server remembers it for its period, and a failure only means it may show again later.
  const dismiss = () => {
    setHidden((now) => new Set(now).add(notice.id));
    dismissNotice(notice.id).catch(() => {});
  };

  return (
    <div className="mst-notice-slot">
      <Alert
        action={
          <>
            {notice.action && target ? (
              <Button color="inherit" data-mst="notice-action" onClick={go} size="small">
                {notice.action.label}
              </Button>
            ) : null}
            {notice.dismissible ? (
              <IconButton aria-label="Dismiss" color="inherit" data-mst="notice-dismiss" onClick={dismiss} size="small">
                <CloseRounded fontSize="small" />
              </IconButton>
            ) : null}
          </>
        }
        className="mst-notice"
        data-mst="notice-bar"
        severity={notice.severity}
      >
        {notice.body ?? notice.title}
      </Alert>
    </div>
  );
}
