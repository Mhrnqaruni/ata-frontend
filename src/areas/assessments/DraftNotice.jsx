// The wizard's draft lines (Phase 1.64, design §3.2 and §3.6): "Draft saved" in the subtitle, a refused save's line,
// and in place of the steps a closed draft's line, or the other space's words with the button that switches.
// Area: assessments

import { Alert, Box, Button, Paper } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { useSpace } from '../organizations/SpaceProvider';
import { NOTES, SPACES } from '../organizations/words';

/** The subtitle: "<name> · Draft saved", or "· Changes not saved" in the error colour; without a name, the state. */
export function DraftSaved({ name, failed }) {
  const shown = String(name || '').trim();
  return (
    <>
      {shown ? `${shown} · ` : ''}
      <span style={failed ? { color: 'var(--mst-error)' } : undefined}>
        {failed ? 'Changes not saved' : 'Draft saved'}
      </span>
    </>
  );
}

/** The page's subtitle while a draft is open (design §3.2), from useServerDraft's answer; nothing otherwise. */
export const draftSubtitle = (draft, name) => draft.open && <DraftSaved name={name} failed={draft.failed} />;

/** A closed draft's line, or a refused save's, with Go to Assessments under it, as in the wizard's other notices. */
export function DraftRefused({ words }) {
  const navigate = useNavigate();
  return (
    <Alert severity="error" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
      {words}
      <Box>
        <Button size="small" onClick={() => navigate('/assessments')} sx={{ ml: -1, mt: 0.5 }}>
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
    <Alert severity="info" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
      {NOTES.itemIn('draft', space)}
      <Box>
        <Button size="small" onClick={change} sx={{ ml: -1, mt: 0.5 }}>
          {NOTES.switchTo(space)}
        </Button>
      </Box>
    </Alert>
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
