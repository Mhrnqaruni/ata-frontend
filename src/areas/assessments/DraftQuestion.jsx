// One question of "Check the questions" in a new assessment: its row with label, text and marks, and below it, once it's
// opened, the reading's notes and the fields for the marks, the question, the model answer and the marking scheme.
// Area: assessments

import { memo, useCallback } from 'react';
import { TextField, Chip, IconButton } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import useNumberInput from '../../hooks/useNumberInput';
import MathInputWithPreview from '../../components/common/MathInputWithPreview';
import MathTextDisplay from '../../components/common/MathTextDisplay';
import { QuestionReadingNotes } from '../../components/assessments/uploader/ExtractionReviewNotes';
import { questionName } from '../../utils/questionLabels';
import { markText } from './AnswerKeyText';

const MaxScoreField = ({ value, onChange, disabled }) => {
  const props = useNumberInput(value || 0, onChange, { defaultValue: 0, min: 1, max: 1000, integer: false });
  return (
    <TextField
      type="number"
      label="Marks"
      {...props}
      disabled={disabled}
      inputProps={{ min: 1 }}
      sx={{ maxWidth: 150 }}
    />
  );
};

// One of its texts, with the preview of its formulas. Each works out its own height again when it's drawn, which is slow
// on a long page, so only the one that's typed in is.
const Field = memo(({ field, onText, ...props }) => (
  <MathInputWithPreview
    fullWidth
    multiline
    minRows={2}
    onChange={(event) => onText(field, event.target.value)}
    {...props}
  />
));

// question: the question as it is on the page; label: its short name; notes: readingNotes' for it; needs: something is to
// be checked there; dispatch: the wizard's; onToggle(id) opens and closes it.
function DraftQuestion({ question: q, sectionId, label, notes, needs, open, disabled, dispatch, onToggle }) {
  const name = questionName(label);
  // The AI drafted this question's answer and marking criteria (SOT-6.2).
  const drafted = q.markingBasis?.provenance === 'generated';
  const update = useCallback(
    (field, value) =>
      dispatch({ type: 'UPDATE_QUESTION_FIELD', payload: { sectionId, questionId: q.id, field, value } }),
    [dispatch, sectionId, q.id]
  );
  return (
    <div className="mst-sr-q">
      <button
        type="button"
        className="mst-extracted-toggle"
        onClick={() => onToggle(q.id)}
        aria-expanded={open}
        aria-controls={`extracted-${q.id}`}
        aria-label={`${name}: ${q.text || 'Untitled'}${drafted ? ' (AI draft)' : ''}${needs ? ' (Needs review)' : ''}`}
      >
        <span className="mst-question-num" data-note={needs ? 'true' : undefined} aria-hidden="true">
          {label}
        </span>
        <span className="mst-extracted-preview">
          <MathTextDisplay text={q.text || `${name} · add question text`} />
        </span>
        {drafted && (
          <Chip
            component="span"
            size="small"
            color="primary"
            icon={<AutoAwesomeRounded className="mst-ai-glyph" />}
            label="AI draft"
            sx={{ flex: 'none' }}
          />
        )}
        <span className="mst-hint">{markText(q.maxScore ?? 0)}</span>
        <ExpandMoreRounded
          aria-hidden="true"
          sx={{
            fontSize: 20,
            color: 'text.secondary',
            transform: open ? 'rotate(180deg)' : 'none',
          }}
        />
      </button>
      {open && (
        <div id={`extracted-${q.id}`} className="mst-extracted-body">
          <QuestionReadingNotes notes={notes} />
          <div className="mst-extracted-actions">
            <MaxScoreField value={q.maxScore} onChange={(value) => update('maxScore', value)} disabled={disabled} />
            <IconButton
              aria-label={`Remove ${name}`}
              disabled={disabled}
              onClick={() => dispatch({ type: 'REMOVE_QUESTION', payload: { sectionId, questionId: q.id } })}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </div>
          <Field label="Question" field="text" value={q.text || ''} onText={update} disabled={disabled} />
          <div className="mst-form-row">
            <Field label="Model answer" field="answer" value={q.answer || ''} onText={update} disabled={disabled} />
            <Field
              label="Marking scheme"
              field="rubric"
              placeholder="What earns the marks (optional)"
              value={q.rubric || ''}
              onText={update}
              disabled={disabled}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Every key draws the page again, and "See all" opens every question: only the one that changed is drawn with it (Phase
// 1.73: all of them were, and typing froze). The notes are sorted anew each time, so they're compared by what they say.
const same = (before, now) =>
  Object.keys(now).every((key) =>
    key === 'notes' ? JSON.stringify(before.notes) === JSON.stringify(now.notes) : Object.is(before[key], now[key])
  );
export default memo(DraftQuestion, same);
