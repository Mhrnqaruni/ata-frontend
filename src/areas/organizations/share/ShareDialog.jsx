// The Share dialog for a quiz or a file (Phase 1.52 S4.1; design §3.1): Only you, Specific teachers or All teachers. It
// opens on the current setting, and its main button says the result: Share, Save or Stop sharing. A phone's is full screen.
// Area: organizations

import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Tooltip,
  useMediaQuery,
} from '@mui/material';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { usePeople } from '../queries';
import ShareChoices from './ShareChoices';
import {
  CHOICES,
  canSave,
  choiceOf,
  listTeachers,
  losesAccess,
  pickedOf,
  primaryOf,
  refusalFor,
  savedMessage,
  toggled,
} from './shareRules';
import { SHARE } from './shareWords';
import './share.css';

const BUTTON_WORDS = { share: SHARE.share, save: SHARE.save, stop: SHARE.stop };
const BUSY_WORDS = { share: SHARE.sharing, save: SHARE.saving, stop: SHARE.saving };

// The server's code on a failed call: the quiz calls carry it in `data`, the others in `response.data`.
const codeIn = (failure) => failure?.data?.code ?? failure?.response?.data?.code ?? '';

/**
 * `kind` is 'quiz' or 'file'; `title` the item's; `organization` is { id, name }; `current` is who has it now
 * (shareRules' readSharedWith, or null for nobody); `owner` is { id, name } when an admin opens a colleague's item.
 * `onSave({ scope, userIds })` makes the change, with scope 'none' (stop sharing), 'people' or 'everyone', and rejects
 * with the teacher's words in its message; `onSaved(message)` hears the snackbar's words; `onClose()` closes it.
 * Mount it when it opens and drop it when it closes: it keeps what it opened on.
 */
export default function ShareDialog({
  kind,
  title,
  organization,
  current = null,
  owner = null,
  onSave,
  onSaved,
  onClose,
}) {
  const [before] = useState(current); // who has it as the dialog opens: what a change is measured against
  const [ownedBy] = useState(owner);
  const [choice, setChoice] = useState(() => choiceOf(before));
  const [picked, setPicked] = useState(() => pickedOf(before));
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const people = usePeople(organization.id);
  const phone = useMediaQuery('(max-width:599px)');
  const teachers = useMemo(() => listTeachers(people.data, before, ownedBy), [people.data, before, ownedBy]);
  const primary = primaryOf(before, choice);
  const isFile = kind === 'file';
  let meaning = SHARE.meaningQuiz;
  if (isFile) meaning = SHARE.meaningFile;
  else if (ownedBy) meaning = SHARE.meaningQuizOwner(ownedBy.name);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await onSave({ scope: choice, userIds: choice === CHOICES.people ? picked : [] });
    } catch (failure) {
      const code = codeIn(failure);
      if (code === 'RECIPIENTS_INVALID') void people.refetch(); // someone left meanwhile: the list is read again
      setError(refusalFor(code, organization.name) || failure?.message || SHARE.failed);
      setBusy(false);
      return;
    }
    const names = teachers.filter((one) => picked.includes(one.id)).map((one) => one.name);
    onSaved?.(savedMessage(choice, names, organization.name));
    onClose();
  }

  return (
    <Dialog
      aria-labelledby="share-title"
      className="mst-share-dialog"
      fullScreen={phone}
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ 'data-mst': 'share-dialog' }}
    >
      <DialogTitle id="share-title">
        <Tooltip title={title} placement="bottom-start">
          <span className="mst-share-title">{SHARE.title(title)}</span>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        {ownedBy ? <p className="mst-share-owner">{SHARE.owner(ownedBy.name)}</p> : null}
        <p className="mst-share-label">{SHARE.who}</p>
        <ShareChoices
          choice={choice}
          disabled={busy}
          onChoice={setChoice}
          onSearch={setSearch}
          onToggle={(id) => setPicked((now) => toggled(now, id))}
          organization={organization}
          owner={ownedBy}
          people={people}
          picked={picked}
          search={search}
          teachers={teachers}
        />
        {choice === CHOICES.none ? null : <p className="mst-share-meaning">{meaning}</p>}
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      {losesAccess(before, choice, picked) ? (
        <div className="mst-share-warn" data-mst="share-warning" role="status">
          <WarningAmberRounded aria-hidden="true" />
          <span>{isFile ? SHARE.loseFile : SHARE.loseQuiz}</span>
        </div>
      ) : null}
      <DialogActions className="mst-share-actions">
        <Button data-mst="cancel" disabled={busy} onClick={onClose} variant="outlined">
          {SHARE.cancel}
        </Button>
        <Button
          data-mst="share-save"
          disabled={busy || !canSave(before, choice, picked)}
          onClick={save}
          sx={{ minWidth: 128 }}
          variant="contained"
        >
          {busy ? BUSY_WORDS[primary] : BUTTON_WORDS[primary]}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
