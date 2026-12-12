// Delete for good (Phase 1.63 R2, design.md §3.5b), from the class page or the Students page: it checks the ticked
// students first (the delete run as a dry run), names every student who goes and who stays and why, then deletes.
// Area: academics

import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { useSnackbar } from '../../hooks/useSnackbar';
import studentService from '../../services/studentService';
import { REMOVAL, checkingTitle, deleteWords, doneWords, failureWords } from './removalWords.js';

const WELL = {
  mt: 2,
  p: '12px 16px',
  bgcolor: 'var(--mst-well)',
  border: '1px solid var(--mst-edge)',
  borderRadius: '14px',
};
const LINE = { fontSize: 14, color: 'var(--mst-ink)' };

/**
 * Mount it with a new `key` for each opening, so each one starts with a fresh check.
 * @param {Array<{id: string, name: string}>} props.students - The ticked students, as the page shows them
 * @param {string} [props.classId] - The class page's class: a student in another of the teacher's classes stays, and
 *   the kept ones stay ticked
 * @param {function} props.onDone - Called after the delete with the ids of the ticked students who stayed
 */
export default function RemoveStudentsDialog({ open, students, classId, onClose, onDone }) {
  const { showSnackbar } = useSnackbar();
  const [check, setCheck] = useState(null); // the dry run's answer
  const [checkError, setCheckError] = useState('');
  const [attempt, setAttempt] = useState(0); // Try again reads the check again
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    studentService
      .checkRemoval(
        students.map((student) => student.id),
        classId
      )
      .then((answer) => live && setCheck(answer))
      .catch((failure) => live && setCheckError(failureWords(failure, REMOVAL.checkFailed)));
    return () => {
      live = false;
    };
  }, [open, students, classId, attempt]);

  const retry = () => {
    setCheckError('');
    setAttempt((value) => value + 1);
  };

  // `/remove`'s answer wins over the check's (SOT-3): its kept students are the ones that stay ticked.
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await studentService.remove(
        students.map((student) => student.id),
        classId
      );
      const keptIds = new Set((result.kept || []).map((item) => String(item.id)));
      showSnackbar(doneWords(result), 'success');
      onDone(students.filter((student) => keptIds.has(String(student.id))).map((student) => student.id));
    } catch (failure) {
      setError(failureWords(failure, REMOVAL.deleteFailed));
      setBusy(false);
    }
  };

  const words = check ? deleteWords(students, check, Boolean(classId)) : null;

  const renderBody = () => {
    if (checkError) {
      return (
        <Alert
          action={
            <Button color="inherit" onClick={retry} size="small">
              {REMOVAL.tryAgain}
            </Button>
          }
          severity="error"
        >
          {checkError}
        </Alert>
      );
    }
    if (!words) {
      return (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <CircularProgress size={18} />
          <Typography sx={LINE}>{REMOVAL.checking(students.length)}</Typography>
        </Box>
      );
    }
    return (
      <>
        {words.names ? (
          <>
            <Typography sx={{ ...LINE, color: 'var(--mst-ink-2)' }}>{REMOVAL.forGood}</Typography>
            <Typography sx={{ ...LINE, mt: 1.5 }}>{words.names}</Typography>
            {words.pastLine ? (
              <Typography sx={{ ...LINE, mt: 1, color: 'var(--mst-ink-2)' }}>{words.pastLine}</Typography>
            ) : null}
          </>
        ) : null}
        {words.keptLines.length ? (
          <Box sx={words.allKept ? { ...WELL, mt: 0 } : WELL}>
            <Typography sx={{ ...LINE, fontWeight: 600, mb: 0.5 }}>{words.keptHeading}</Typography>
            {words.keptLines.map((line) => (
              <Typography key={line.id} sx={LINE}>
                {line.words}
              </Typography>
            ))}
            {words.classLine ? (
              <Typography sx={{ ...LINE, mt: 1, color: 'var(--mst-ink-2)' }}>{words.classLine}</Typography>
            ) : null}
          </Box>
        ) : null}
      </>
    );
  };

  return (
    <Dialog
      aria-labelledby="remove-students-title"
      fullWidth
      maxWidth="sm"
      onClose={busy ? undefined : onClose}
      open={open}
      PaperProps={{ 'data-mst': 'delete-students-dialog' }}
      scroll="paper"
    >
      <DialogTitle id="remove-students-title">{words ? words.title : checkingTitle(students)}</DialogTitle>
      <DialogContent dividers>
        {renderBody()}
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        {words?.allKept ? (
          <Button data-mst="close" onClick={onClose} variant="contained">
            {REMOVAL.close}
          </Button>
        ) : (
          <>
            <Button data-mst="cancel" disabled={busy} onClick={onClose} variant="outlined">
              {REMOVAL.cancel}
            </Button>
            <Button
              color="error"
              data-mst="delete-students"
              disabled={!words || busy}
              onClick={confirm}
              variant="contained"
            >
              {busy ? REMOVAL.deleting : words?.button || REMOVAL.deleteForGood}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
