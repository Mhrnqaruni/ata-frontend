// The Define step's sources (Phase 1.64, SOT-4, SOT-5): the paper and key, the button that reads them, its progress.
// After a reading, one row names the files read; a change keeps the questions, and Read again shows while they differ.
// Area: assessments

import { useState } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import OrderedDocumentUploader from '../../components/assessments/uploader/OrderedDocumentUploader';
import usePageCounts from '../../hooks/usePageCounts';

// Every name, joined as a sentence ("a, b and c"), so a missing page shows; the CSS keeps it to two lines.
const nameList = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
const twoLines = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

// The questions differ from the reading's own result, so Read again would replace edits: it asks first (D13). With no
// result at hand (a retry's questions, or after a failed Read again) it can't tell, so it asks too.
const edited = (config, result) => JSON.stringify(config) !== JSON.stringify(result);

/**
 * @param {object} props
 * @param {object} props.state - the wizard's state (its files, questions, the files that were read, and stage)
 * @param {Function} props.dispatch - the wizard's reducer dispatch
 * @param {object|null} props.analysis - the reading's last status from the server, with its own result
 * @param {boolean} props.filesDiffer - the files differ from the files the questions were read from
 * @param {Function} props.onRead - sends every file to be read
 * @param {React.ReactNode} props.why - the line that says why Next is grey; beside the button while there's no reading,
 *   and while one runs
 */
export default function DefineSources({ state, dispatch, analysis, filesDiffer, onRead, why }) {
  const docPages = usePageCounts([...state.questionFiles, ...state.answerKeyFiles]);
  const reading = state.status === 'parsing';
  const read = Boolean(state.config);
  // "Add or change files" opens the uploaders for the files that were read, until the step is left; a new reading
  // folds them back. They're always open before a reading, and while the files differ.
  const [openFor, setOpenFor] = useState(undefined);
  const open = !read || filesDiffer || openFor === state.readFiles;
  const [asking, setAsking] = useState(false);
  const names = [...state.questionFiles, ...state.answerKeyFiles].map((file) => file.name);
  const readAgain = () => (read && edited(state.config, analysis?.result) ? setAsking(true) : onRead());
  return (
    <>
      {open ? (
        <div className="mst-form-row">
          <OrderedDocumentUploader
            title="Question paper"
            group="question paper"
            onChange={(files) => dispatch({ type: 'SET_QUESTION_FILES', payload: files })}
            files={state.questionFiles}
            disabled={reading}
            fileMeta={docPages}
          />
          <OrderedDocumentUploader
            title="Answer key (optional)"
            group="answer key"
            onChange={(files) => dispatch({ type: 'SET_ANSWER_KEY_FILES', payload: files })}
            files={state.answerKeyFiles}
            disabled={reading}
            fileMeta={docPages}
          />
        </div>
      ) : (
        <div className="mst-structure-row">
          {/* A text button, like the reviewer's "Add a question": adding a page is the rare job (design §3.3). */}
          <Button
            size="small"
            onClick={() => setOpenFor(state.readFiles)}
            sx={{ ml: '-8px', flex: 'none', whiteSpace: 'nowrap' }}
          >
            Add or change files
          </Button>
          {names.length > 0 && (
            <Box component="p" className="mst-hint" sx={{ m: 0, flex: '1 1 240px', ...twoLines }}>
              Read from {nameList(names)}.{state.answerKeyFiles.length ? '' : ' No answer key.'}
            </Box>
          )}
        </div>
      )}
      {(!read || filesDiffer) && (
        <div className="mst-structure-row">
          <Button
            className="mst-ai"
            variant="contained"
            onClick={readAgain}
            disabled={!state.questionFiles.length || reading}
            startIcon={reading ? <CircularProgress size={18} color="inherit" /> : <AutoAwesomeRounded />}
          >
            {reading ? 'Reading documents…' : read ? 'Read again' : 'Structure assessment'}
          </Button>
          {read && !reading ? (
            <Box component="p" className="mst-hint" sx={{ m: 0 }}>
              The questions below were read before you changed the files.
            </Box>
          ) : (
            why
          )}
        </div>
      )}
      {/* While it reads: the bar, and the warning when the worker goes quiet. The words are the line beside the button. */}
      {reading ? (
        <div className="mst-ai-progress" role="status">
          <div className="mst-ai-bar" />
          {analysis?.status === 'running' &&
            analysis.heartbeat_at &&
            Date.parse(analysis.clock.server_now) - Date.parse(analysis.heartbeat_at) > 30000 && (
              <Alert severity="warning">No recent worker update. Showing the last confirmed stage.</Alert>
            )}
        </div>
      ) : null}
      <ConfirmationModal
        open={asking}
        title="Read the files again?"
        description="Your changes to the questions will be replaced."
        confirmLabel="Read again"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onRead();
        }}
      />
    </>
  );
}
