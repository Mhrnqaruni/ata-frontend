// Make a copy (design.md §3.1, L10; §3.7): the copy's name, selected, with "(copy)" added; "For which classes?", which
// opens the class chooser and is optional (a shared quiz starts with none); and what a copy takes. Mounted afresh per quiz.
// Area: quizzes

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import ClassChooser from '../../../components/tags/ClassChooser';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { useTeacherData } from '../../../hooks/useTeacherData';
import { DETAILS } from '../editor/words';
import ClassNames from '../shared/ClassNames';
import { isUntitled } from '../untitled';
import { copyQuiz, setClasses } from './api';
import { useRecentClasses } from './queries';
import { copyStartClasses, isGone } from './sharing';
import { copyToSpace } from './sharingApi';
import { LIBRARY } from './words';

const NAME_MAX = 200; // a quiz title's limit (models/quiz_model.py)

// The chosen classes and student groups by name, as the class chooser's own lists have them.
const namesOf = (audience, classes, groups) => [
  ...(classes || []).filter((item) => audience.class_ids.includes(item.id)),
  ...(groups || []).filter((item) => audience.tag_ids.includes(item.id)),
];

// quiz: the library item to copy; onCopied(copyId) once the copy is made (and its classes set, if changed). shared: it's
// a colleague's shared quiz, copied through the sharing route, and it starts with no classes, never the original's: those
// are another teacher's. onGone(): the server says it isn't shared any more, so the list can read again.
export default function CopyDialog({ quiz, shared = false, onClose, onCopied, onGone }) {
  const { showSnackbar } = useSnackbar();
  const allClasses = useTeacherData('classes').data;
  const allGroups = useTeacherData('tags').data?.tags;
  // A copy of a quiz that has no title yet needs its own: "Untitled quiz (copy)" would pass for a real one.
  const untitled = isUntitled(quiz);
  const [name, setName] = useState(() => (untitled ? '' : LIBRARY.copyDefault(quiz.title).slice(0, NAME_MAX)));
  const [audience, setAudience] = useState(null); // the chooser's choice; null keeps the original's classes, if it has any
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [gone, setGone] = useState(false); // refused as not shared any more: a copy could only be refused again
  const recent = useRecentClasses(choosing);
  const kept = copyStartClasses(quiz, shared);
  const shown = audience ? namesOf(audience, allClasses, allGroups) : kept;
  const value = audience || { class_ids: kept.map((item) => item.id), tag_ids: [], mode: 'union' };

  const save = async (event) => {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError('');
    let copy;
    try {
      copy = shared ? await copyToSpace(quiz.id, { name: name.trim() }) : await copyQuiz(quiz.id, name.trim());
    } catch (failure) {
      setError(failure.message);
      if (shared && isGone(failure)) {
        setGone(true);
        onGone?.();
      }
      setBusy(false);
      return;
    }
    if (audience) {
      try {
        await setClasses(copy.id, audience);
      } catch (failure) {
        showSnackbar(LIBRARY.copyClassesFailed(failure.message), 'warning', failure.reference);
      }
    }
    onCopied(copy.id);
  };

  return (
    <>
      <Dialog
        open={!choosing}
        onClose={busy ? undefined : onClose}
        maxWidth="xs"
        fullWidth
        aria-labelledby="copy-quiz"
        PaperProps={{ component: 'form', onSubmit: save, 'data-mst': 'copy-dialog' }}
      >
        <DialogTitle id="copy-quiz">{LIBRARY.makeCopy}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2.5 }}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <TextField
            autoFocus
            fullWidth
            label={LIBRARY.copyName}
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            onFocus={(event) => event.target.select()}
            inputProps={{ maxLength: NAME_MAX }}
            helperText={untitled && !name.trim() ? DETAILS.titleMissing : undefined}
          />
          <Box>
            <Typography component="h3" sx={{ fontSize: 14, lineHeight: '20px', fontWeight: 500, mb: 0.75 }}>
              {LIBRARY.copyClasses}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 44 }}>
              <Box sx={{ flex: 1, minWidth: 0, fontSize: 15 }}>
                <ClassNames classes={shown} max={3} />
              </Box>
              <Button variant="outlined" size="small" disabled={busy} onClick={() => setChoosing(true)}>
                {shown.length ? LIBRARY.change : LIBRARY.chooseClasses}
              </Button>
            </Box>
          </Box>
          <Typography sx={{ fontSize: 14, color: 'var(--mst-ink-2)' }}>{LIBRARY.copyKeeps}</Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={onClose}>
            {LIBRARY.cancel}
          </Button>
          <Button type="submit" variant="contained" disabled={busy || gone || !name.trim()}>
            {busy ? LIBRARY.copying : LIBRARY.makeCopy}
          </Button>
        </DialogActions>
      </Dialog>
      <ClassChooser
        open={choosing}
        title={LIBRARY.copyFor}
        value={value}
        recentClassIds={recent.data}
        onClose={() => setChoosing(false)}
        onDone={(choice) => {
          setAudience(choice);
          setChoosing(false);
        }}
      />
    </>
  );
}
