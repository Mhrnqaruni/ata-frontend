// Import with AI (R6, kept with clearer words): a file or pasted text in, questions out, added to the quiz for the
// teacher to check. The request is today's /api/quizzes/ai/parse, unchanged; it runs only on the teacher's press.
// Area: quizzes

import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import UploadDropzone from '../../../components/common/UploadDropzone';
import { readWithAI } from './api';
import ImportFields from './ImportFields';
import { askedFor, importDefaults, typesOk } from './importChoice';
import { importedQuestion } from './questionModel';
import { IMPORT } from './words';

const FILES = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'text/csv': ['.csv'],
  'text/plain': ['.txt'],
};

// The form today's import takes: the file, or the pasted text as a text file, and the choices.
function importForm({ file, text, kind, grade, count, types, level }) {
  const form = new FormData();
  form.append('document', file ?? new File([text.trim()], 'instructions.txt', { type: 'text/plain' }));
  form.append('document_type', kind);
  if (grade.trim()) form.append('grade_level', grade.trim());
  if (kind === 'lecture_material') {
    form.append('num_questions', String(count));
    form.append('question_types', types.join(','));
    form.append('difficulty', level);
  }
  if (text.trim()) form.append('custom_instructions', text.trim());
  return form;
}

function ImportForm({ onAdd, onBusy, onClose }) {
  const [choice, setChoice] = useState({ file: null, ...importDefaults() });
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const set = (patch) => setChoice((now) => ({ ...now, ...patch }));
  const ready = (choice.file || choice.text.trim()) && typesOk(choice) && !reading;

  const run = async () => {
    setReading(true);
    onBusy(true);
    setError('');
    try {
      const data = await readWithAI(importForm(choice));
      if (!data?.questions?.length) throw new Error(IMPORT.none);
      onAdd(data.questions.map(importedQuestion), askedFor(choice));
    } catch (failure) {
      setError(
        /RESOURCE_EXHAUSTED|429/.test(failure.message) || failure.status === 429 ? IMPORT.busy : failure.message
      );
      setReading(false);
      onBusy(false);
    }
  };

  return (
    <>
      <DialogTitle>{IMPORT.title}</DialogTitle>
      <DialogContent className="mst-qe-import">
        {error ? <Alert severity="error">{error}</Alert> : null}
        <ImportFields choice={choice} set={set} disabled={reading}>
          {reading ? (
            <div className="mst-ai-progress" role="status">
              <div className="mst-ai-bar" />
              <span>{IMPORT.reading}</span>
            </div>
          ) : (
            <UploadDropzone
              accept={FILES}
              files={choice.file ? [choice.file] : []}
              hint={IMPORT.fileHint}
              onDrop={(files) => set({ file: files[0] })}
              onRemove={() => set({ file: null })}
              size="compact"
              title={choice.file ? IMPORT.chooseAnother : IMPORT.choose}
            />
          )}
        </ImportFields>
        <p className="mst-qe-note">{IMPORT.check}</p>
      </DialogContent>
      <DialogActions>
        <Button disabled={reading} onClick={onClose}>
          {IMPORT.cancel}
        </Button>
        <Button
          className="mst-ai"
          variant="contained"
          startIcon={<AutoAwesomeRounded />}
          disabled={!ready}
          onClick={run}
        >
          {IMPORT.run}
        </Button>
      </DialogActions>
    </>
  );
}

// onAdd(questions, asked) adds the imported questions; the window then closes. It can't close while AI is reading.
export default function ImportWithAI({ open, onAdd, onClose }) {
  const [busy, setBusy] = useState(false);
  const close = () => {
    setBusy(false);
    onClose();
  };
  return (
    <Dialog open={open} onClose={busy ? undefined : close} maxWidth="sm" fullWidth>
      {open ? (
        <ImportForm
          onBusy={setBusy}
          onAdd={(questions, asked) => {
            setBusy(false);
            onAdd(questions, asked);
          }}
          onClose={close}
        />
      ) : null}
    </Dialog>
  );
}
