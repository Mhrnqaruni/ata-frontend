// The Define step's sources (Phase 1.64, SOT-4, SOT-5; Phase 1.73, W2): the paper and key and the button that reads them, one
// line and bar while they're read, why it failed, or one row with the files that were read, and Read again after a change.
// Area: assessments

import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, AlertTitle, Box, Button, Link } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { GreyLine } from '../../components/common/frame/Frame';
import OrderedDocumentUploader from '../../components/assessments/uploader/OrderedDocumentUploader';
import usePageCounts from '../../hooks/usePageCounts';
import { shortList } from '../../utils/shortList';
import WaitLine from './progress/WaitLine';
import { faultsOf } from './readingState';

// Every name, joined as a sentence ("a, b and c"), so a missing page shows; the CSS keeps it to two lines.
const nameList = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
const twoLines = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

// The questions differ from the reading's own result, so Read again would replace edits: it asks first (D13). With no
// result at hand (a retry's questions, or after a failed Read again) it can't tell, so it asks too.
const edited = (config, result) => JSON.stringify(config) !== JSON.stringify(result);

// While something runs (design 3.3): what, about how long, from which files, and that the teacher may go.
function Running({ line }) {
  const { question, key } = line.files;
  const from = question.length > 0 && (
    <>
      From {shortList([...question, ...key])}.{key.length ? '' : ' No answer key, so AI writes the model answers, too.'}
    </>
  );
  const leave = line.listed && (
    <>
      You can leave this page. You&rsquo;ll find this draft under{' '}
      <Link component={RouterLink} to="/assessments">
        Assessments
      </Link>
      .
    </>
  );
  return <WaitLine at={line.at} box lost={line.lost} note={[from, leave]} wait={line.wait} what={line.what} />;
}

// The draft is just opening (design part 8): where its questions will stand, one thin line for each word to come.
function Opening() {
  const row = { display: 'flex', alignItems: 'center', gap: 2, height: 56, px: 2 };
  return (
    <Box aria-busy="true" aria-label="Opening your draft" role="status" sx={{ display: 'grid', gap: 1.5 }}>
      {['46%', '58%', '40%'].map((width) => (
        <Box key={width} sx={{ ...row, border: '1px solid var(--mst-edge)', borderRadius: '16px' }}>
          <GreyLine width={20} />
          <GreyLine width={width} />
        </Box>
      ))}
    </Box>
  );
}

// A paper that couldn't be read (design 3.4 and 12.1): why, and the same files once more; or, for each file that can't be
// used, what it has and what helps. Trying that one again would fail again, so there's no button.
function NotRead({ reason, files, onTryAgain }) {
  const faults = faultsOf(reason);
  const box = { mb: 2, overflowWrap: 'anywhere' };
  if (faults.length)
    return faults.map(({ title, text }) => (
      <Alert key={title} severity="warning" sx={box}>
        <AlertTitle>{title}</AlertTitle>
        {text}
      </Alert>
    ));
  return (
    <Alert severity="warning" sx={box}>
      <AlertTitle>The paper couldn&rsquo;t be read.</AlertTitle>
      {reason}
      {files && ' Your files are still here.'}
      {onTryAgain && (
        <Box sx={{ mt: 1.5 }}>
          <Button onClick={onTryAgain} variant="contained">
            Try again
          </Button>
        </Box>
      )}
    </Alert>
  );
}

/**
 * @param {object} props
 * @param {object} props.state - the wizard's state (its files, questions and the files that were read)
 * @param {Function} props.dispatch - the wizard's reducer dispatch
 * @param {object} props.reading - useReading's answer: `line`, `result`, `failed` and `read`, which sends every file
 * @param {boolean} props.filesDiffer - the files differ from the files the questions were read from
 * @param {boolean} props.unread - the paper couldn't be read, and these are still the same files
 * @param {boolean} props.disabled - the draft is just being named
 * @param {React.ReactNode} props.why - the line that says why Next is grey, beside the button before a reading
 */
export default function DefineSources({ state, dispatch, reading, filesDiffer, unread, disabled, why }) {
  const docPages = usePageCounts([...state.questionFiles, ...state.answerKeyFiles]);
  const read = Boolean(state.config);
  // "Add or change files" opens the uploaders for the files that were read, until the step is left; a new reading
  // folds them back. They're always open before a reading, and while the files differ.
  const [openFor, setOpenFor] = useState(undefined);
  const open = !read || filesDiffer || openFor === state.readFiles;
  const [asking, setAsking] = useState(false);
  const names = [...state.questionFiles, ...state.answerKeyFiles].map((file) => file.name);
  const readAgain = () => (read && edited(state.config, reading.result) ? setAsking(true) : reading.read());
  if (reading.line) return reading.line.what ? <Running line={reading.line} /> : <Opening />;
  return (
    <>
      {reading.failed && (
        <NotRead
          files={state.questionFiles.length > 0}
          onTryAgain={unread ? reading.read : undefined}
          reason={reading.failed}
        />
      )}
      {open ? (
        <div className="mst-form-row">
          <OrderedDocumentUploader
            title="Question paper"
            group="question paper"
            onChange={(files) => dispatch({ type: 'SET_QUESTION_FILES', payload: files })}
            files={state.questionFiles}
            disabled={disabled}
            fileMeta={docPages}
          />
          <OrderedDocumentUploader
            title="Answer key (optional)"
            group="answer key"
            onChange={(files) => dispatch({ type: 'SET_ANSWER_KEY_FILES', payload: files })}
            files={state.answerKeyFiles}
            disabled={disabled}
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
      {(!read || filesDiffer) && !unread && (
        <div className="mst-structure-row">
          <Button
            className="mst-ai"
            variant="contained"
            onClick={readAgain}
            disabled={!state.questionFiles.length || disabled}
            startIcon={<AutoAwesomeRounded />}
          >
            {read ? 'Read again' : 'Structure assessment'}
          </Button>
          {read ? (
            <Box component="p" className="mst-hint" sx={{ m: 0 }}>
              The questions below were read before you changed the files.
            </Box>
          ) : (
            why
          )}
        </div>
      )}
      <ConfirmationModal
        open={asking}
        title="Read the files again?"
        description="Your changes to the questions will be replaced."
        confirmLabel="Read again"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          reading.read();
        }}
      />
    </>
  );
}
