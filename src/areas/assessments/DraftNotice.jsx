// The wizard's draft lines (Phase 1.64, design §3.2 and §3.6): how the saving stands in the subtitle, a refused save's line,
// and in place of the steps a closed draft's line, or the other space's words with the button that switches.
// Area: assessments

import { Alert, Box, Button, Paper } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { confirmLeave } from '../../services/leaving';
import { SpaceNotice } from '../organizations/OtherSpaceNotice';
import { useSpace } from '../organizations/SpaceProvider';
import { NOTES, SPACES } from '../organizations/words';

/**
 * The subtitle: "<name> · Draft saved", "· Saving…" while a change isn't on the server yet, or "· Changes not saved" in
 * the error colour; without a name, the state.
 */
export function DraftSaved({ name, failed, waiting }) {
  const shown = String(name || '').trim();
  return (
    <>
      {shown ? `${shown} · ` : ''}
      <span style={failed ? { color: 'var(--mst-error)' } : undefined}>
        {failed ? 'Changes not saved' : waiting ? 'Saving…' : 'Draft saved'}
      </span>
    </>
  );
}

/** The page's subtitle while a draft is open (design §3.2), from useServerDraft's answer; its name while it's opening. */
export const draftSubtitle = (draft, name) =>
  draft.open ? <DraftSaved name={name} failed={draft.failed} waiting={draft.waiting} /> : name;

/** A closed draft's line, or a refused save's, with Go to Assessments under it, as in the wizard's other notices. */
export function DraftRefused({ words }) {
  const navigate = useNavigate();
  return (
    <Alert severity="error" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
      {words}
      <Box>
        <Button size="small" onClick={() => confirmLeave() && navigate('/assessments')} sx={{ ml: -1, mt: 0.5 }}>
          Go to Assessments
        </Button>
      </Box>
    </Alert>
  );
}

// A draft in the space this tab isn't in: the app's own words (quizzes use them too), and the switch, which reopens
// this page in the other space. It's information, not an error (D35).
function OtherSpace() {
  const { showSnackbar } = useSnackbar();
  const shell = useSpace();
  const inOrganization = Boolean(shell?.space?.id);
  const space = inOrganization ? SPACES.personal : shell?.organization?.name || SPACES.unnamed;
  const change = () =>
    shell
      ?.switchSpace(inOrganization ? null : shell.organization?.id, { reopen: true })
      .catch(() => showSnackbar(SPACES.switchFailed, 'error'));
  return (
    <SpaceNotice button={{ children: NOTES.switchTo(space), onClick: change }} data-mst="draft-other-space">
      {NOTES.itemIn('draft', space)}
    </SpaceNotice>
  );
}

/**
 * The wizard, or in its place (design §3.6) a closed draft's line or the other space's, in the wizard's frame and with
 * no Back or Next: there's nothing to fill there.
 */
export default function DraftNotice({ closed, otherSpace, children }) {
  if (!closed && !otherSpace) return children;
  return (
    <Paper className="mst-rim mst-wizard" data-enter="">
      {closed ? <DraftRefused words={closed} /> : <OtherSpace />}
    </Paper>
  );
}
