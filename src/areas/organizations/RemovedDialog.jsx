// The dialog that says the teacher is no longer in their organisation (design §3.9): removed, or left in another tab, in
// neutral words; or (Phase 1.52) that an admin deleted it. One button; the app is already back in Personal.
// Area: organizations

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { SPACES } from './words';

/**
 * `removed` is { name, saved, open, deleted }; the name is null when none was stored, `saved` is true after a failed save,
 * and `deleted` says an admin deleted the organisation, which says so and doesn't promise the work "stays there".
 */
export default function RemovedDialog({ removed, onClose }) {
  const { name = null, saved = false, open = false, deleted = false } = removed || {};
  return (
    <Dialog aria-labelledby="removed-title" onClose={onClose} open={open} PaperProps={{ 'data-mst': 'removed-dialog' }}>
      <DialogTitle id="removed-title">{deleted ? SPACES.deletedTitle(name) : SPACES.removedTitle(name)}</DialogTitle>
      <DialogContent>
        <DialogContentText>{deleted ? SPACES.deletedLine : SPACES.removedLine(name)}</DialogContentText>
        {saved ? <DialogContentText sx={{ mt: 1 }}>{SPACES.notSaved}</DialogContentText> : null}
      </DialogContent>
      <DialogActions>
        <Button autoFocus data-mst="ok" onClick={onClose} variant="contained">
          {SPACES.ok}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
