// "Match … to a student?" for a paper that matched nobody (Phase 1.73, W4; design.md 5.2), as the quizzes do it for a guest:
// one list with the class's students, the likeliest first. Those with a paper already stay in it, grey, with the reason.
// Area: assessments

import { useEffect, useState } from 'react';
import { MenuItem, TextField } from '@mui/material';
import ConfirmDialog from '../../quizzes/shared/ConfirmDialog';
import matchingService from './matchingService';
import useMatching from './useMatching';
import { label, nobody, secondLine, WORDS } from './words';
import './matching.css';

// paper: { id, name, number }, as words.js's paperOf reads it.
export default function MatchPaperDialog({ jobId, paper, onClose }) {
  const { give } = useMatching(jobId);
  const [students, setStudents] = useState(null); // null until the class list is here
  const [asked, setAsked] = useState(0); // grows when the list has to be read again
  const [chosen, setChosen] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refused, setRefused] = useState(false);
  const [never, setNever] = useState(''); // why this paper can't be matched to anybody, in the server's words

  useEffect(() => {
    let open = true;
    matchingService.students(jobId, paper.id).then(
      (list) => open && setStudents(list),
      (failure) => {
        if (!open) return;
        const answered = failure.status < 500;
        setNever(answered ? failure.message : '');
        setError((shown) => (answered ? '' : shown || failure.message));
      }
    );
    return () => {
      open = false;
    };
  }, [jobId, paper.id, asked]);

  const none = never || (students && nobody(students));
  // After a refusal the list is read again, and the student who was chosen may have a paper by then.
  const student = students?.find((one) => one.id === chosen && !one.hasPaper);

  async function match() {
    if (!student) return setError(WORDS.chooseFirst);
    setBusy(true);
    setError('');
    try {
      if (await give(paper, student)) onClose();
    } catch (failure) {
      setError(failure.message);
      setRefused(true);
      setAsked((count) => count + 1);
    }
    setBusy(false);
  }

  function close() {
    if (refused || never) matchingService.readAgain(jobId, paper.id);
    onClose();
  }

  function loadAgain() {
    setError('');
    setAsked((count) => count + 1);
  }

  // The list couldn't be read: the window's button reads it again. Nobody is free: only "Close".
  const unread = !students && Boolean(error);
  return (
    <ConfirmDialog
      busy={busy}
      busyLabel={WORDS.matching}
      cancelLabel={none ? WORDS.close : undefined}
      confirmLabel={none ? null : unread ? WORDS.tryAgain : WORDS.match}
      error={error}
      onCancel={close}
      onConfirm={unread ? loadAgain : match}
      open
      title={WORDS.title(paper)}
    >
      <p className="mst-match-text">{none || WORDS.text(paper)}</p>
      {none ? null : (
        <TextField
          SelectProps={{
            displayEmpty: true,
            renderValue: () =>
              student ? (
                label(student)
              ) : (
                <span className="mst-match-hint">{students || error ? WORDS.choose : WORDS.loading}</span>
              ),
          }}
          disabled={busy || !students}
          fullWidth
          label={WORDS.field}
          onChange={(event) => {
            setChosen(event.target.value);
            setError('');
          }}
          select
          value={student ? chosen : ''}
        >
          {(students ?? []).map((one) => (
            <MenuItem className="mst-match-option" disabled={one.hasPaper} key={one.id} value={one.id}>
              <span className="mst-match-student">{label(one)}</span>
              {secondLine(one) ? <span className="mst-match-second">{secondLine(one)}</span> : null}
            </MenuItem>
          ))}
        </TextField>
      )}
    </ConfirmDialog>
  );
}
