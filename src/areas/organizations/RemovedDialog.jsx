// The dialog that says the teacher is no longer in their organisation (design §3.9): removed, or left in another tab, in neutral
// words; or that an admin deleted it. While their work there can go back, it says until when, with the button (Phase 1.58).
// Area: organizations

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { TakeBackButton } from '../space_moves/BringButton';
import { openTakeBack } from '../space_moves/MoveHost';
import { WORK } from '../space_moves/offerWords';
import { SPACES } from './words';

/**
 * `removed` is { name, saved, open, deleted, place }; the name is null when none was stored, `saved` is true after a failed save,
 * `deleted` says an admin deleted the organisation, and `place` is that organisation as GET /api/space-moves has it, if it does.
 */
export default function RemovedDialog({ removed, onClose }) {
  const { name = null, saved = false, open = false, deleted = false, place } = removed || {};
  const until = place?.take_back_until;
  const takeBack = () => {
    onClose();
    openTakeBack(place);
  };
  return (
    <Dialog aria-labelledby="removed-title" onClose={onClose} open={open} PaperProps={{ 'data-mst': 'removed-dialog' }}>
      <DialogTitle id="removed-title">{deleted ? SPACES.deletedTitle(name) : SPACES.removedTitle(name)}</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {deleted ? SPACES.deletedLine : SPACES.removedLine}{' '}
          {until ? WORK.until(deleted ? 'your work' : 'it', until) : SPACES.backInPersonal}
        </DialogContentText>
        {saved ? <DialogContentText sx={{ mt: 1 }}>{SPACES.notSaved}</DialogContentText> : null}
      </DialogContent>
      <DialogActions>
        <Button autoFocus={!until} data-mst="ok" onClick={onClose} variant={until ? 'outlined' : 'contained'}>
          {SPACES.ok}
        </Button>
        {until ? <TakeBackButton onClick={takeBack} variant="contained" /> : null}
      </DialogActions>
    </Dialog>
  );
}
