// "Import from the shared library", step 2 (design §3.4): the Import with AI form with the chosen file preset: its chip opens it,
// a PDF over 20 pages needs its pages, and Import questions runs the same AI path through the library's route.
// Area: quizzes

import { useState } from 'react';
import { Alert, Button, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import { makeQuestions } from '../../../services/sharedLibraryService';
import FileChip from '../../shared_library/FileChip';
import PageRange from '../../shared_library/PageRange';
import { openFile } from '../../shared_library/fileOpen';
import { metaLine } from '../../shared_library/fileRules';
import { PICK } from '../../shared_library/importWords';
import { LIBRARY } from '../../shared_library/words';
import { needsRange, pagesParam, rangeState, startPage } from '../../shared_library/pageRules';
import ImportFields from './ImportFields';
import { askedFor, asksForPages, importBody, importDefaults, importWords, typesOk } from './importChoice';
import { importedQuestion } from './questionModel';
import { IMPORT } from './words';

// file: the library file chosen in step 1; onBack() returns to the list; onBusy(true) while AI reads; onAdd(questions)
// with the questions to add.
export default function LibraryImportForm({ file, onBack, onBusy, onAdd }) {
  const [choice, setChoice] = useState(importDefaults);
  const [range, setRange] = useState({ from: '', to: '' }); // empty: a book's first pages are its cover and contents
  const [asked, setAsked] = useState(false); // the server wanted pages though the file's count didn't say
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const set = (patch) => setChoice((now) => ({ ...now, ...patch }));
  const pages = rangeState(range, file.pageCount);
  const ranged = file.kind === 'pdf' && (needsRange(file.pageCount) || asked);
  const ready = typesOk(choice) && (!ranged || pages.problem === null) && !reading;

  const stop = (message) => {
    setError(message);
    setReading(false);
    onBusy(false);
  };
  const run = async () => {
    setReading(true);
    onBusy(true);
    setError('');
    try {
      const data = await makeQuestions(file.id, importBody(choice, ranged ? pagesParam(pages) : null));
      if (data?.questions?.length) onAdd(data.questions.map(importedQuestion), askedFor(choice));
      else stop(IMPORT.none);
    } catch (failure) {
      if (asksForPages(failure)) setAsked(true);
      stop(importWords(failure));
    }
  };

  return (
    <>
      <DialogTitle>{PICK.title}</DialogTitle>
      <DialogContent className="mst-qe-import">
        {error ? <Alert severity="error">{error}</Alert> : null}
        <FileChip
          kind={file.kind}
          name={file.name}
          line={file.kind === 'pdf' && file.pageCount ? LIBRARY.pages(file.pageCount) : metaLine(file)}
          onOpen={() => void openFile(file, { page: startPage(pages) }).catch(() => setError(LIBRARY.openFailed))}
        />
        {ranged ? <PageRange pageCount={file.pageCount} value={range} onChange={setRange} disabled={reading} /> : null}
        <ImportFields choice={choice} set={set} disabled={reading}>
          {reading ? (
            <div className="mst-ai-progress" role="status">
              <div className="mst-ai-bar" />
              <span>{IMPORT.reading}</span>
            </div>
          ) : null}
        </ImportFields>
        <p className="mst-qe-note">{IMPORT.check}</p>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" disabled={reading} onClick={onBack} data-mst="library-import-back">
          {PICK.back}
        </Button>
        <Button
          className="mst-ai"
          variant="contained"
          startIcon={<AutoAwesomeRounded />}
          disabled={!ready}
          onClick={run}
          data-mst="library-import-run"
        >
          {IMPORT.run}
        </Button>
      </DialogActions>
    </>
  );
}
