// Lets the teacher check and edit the AI-read questions, model answers, marking scheme and marks before grading.
// Area: assessments

import React, { useEffect, useRef, useState } from 'react';
import { TextField, Button, Chip, IconButton } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import useNumberInput from '../../../hooks/useNumberInput';
import MathInputWithPreview from '../../common/MathInputWithPreview';
import MathTextDisplay from '../../common/MathTextDisplay';
import QuestionNavigator from '../../common/QuestionNavigator';
import { QuestionReadingNotes } from './ExtractionReviewNotes';
import { markText } from '../../../areas/assessments/AnswerKeyText';
import { readingNotes } from '../../../areas/assessments/readingNotes';
import { questionName } from '../../../utils/questionLabels';
import './structure-reviewer.css';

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

// `reading`: the reading's own result, not the edited config, so typing a model answer never brings back a note.
export default function StructureReviewer({ config, dispatch, disabled, reading }) {
  const questions = config.sections.flatMap((section) => section.questions);
  const questionIds = new Set(questions.map((question) => question.id));
  const { labels, at, missing } = readingNotes(config, reading);
  // Something to check there: a note, or nothing to mark by yet.
  const needs = new Set([...at.keys(), ...missing.map((place) => questions[place].id)]);
  const [expanded, setExpanded] = useState(questions[0] ? [questions[0].id] : []);
  const [selectedId, setSelectedId] = useState(questions[0]?.id);
  const [showAll, setShowAll] = useState(false);
  const activeId = questionIds.has(selectedId) ? selectedId : questions[0]?.id;
  const selectQuestion = (id) => {
    setSelectedId(id);
    setShowAll(false);
    setExpanded((previous) => (previous.includes(id) ? previous : [...previous, id]));
  };
  const navItems = questions.map((question, index) => ({
    id: question.id,
    label: labels[index],
    number: index + 1,
    title: question.text || 'Untitled question',
    state: needs.has(question.id) ? 'Needs review' : undefined,
  }));
  const known = useRef(new Set(questions.map((q) => q.id)));
  useEffect(() => {
    const ids = new Set(config.sections.flatMap((section) => section.questions.map((q) => q.id)));
    const added = [...ids].filter((id) => !known.current.has(id));
    setExpanded((previous) => [...previous.filter((id) => ids.has(id)), ...added]);
    if (added.length) {
      setSelectedId(added[added.length - 1]);
      setShowAll(false);
    }
    known.current = ids;
  }, [config.sections]);
  const update = (sectionId, questionId, field, value) =>
    dispatch({ type: 'UPDATE_QUESTION_FIELD', payload: { sectionId, questionId, field, value } });
  const toggle = (id) =>
    setExpanded((previous) => (previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id]));
  return (
    <div className="mst-structure-review">
      {config.paperInstructions && (
        <MathInputWithPreview
          fullWidth
          multiline
          minRows={2}
          maxRows={8.5} // a long one scrolls, so the questions stay in sight; half a line shows that there's more
          label="Paper instructions"
          value={config.paperInstructions}
          disabled={disabled}
          helperText="These instructions apply to every question."
          onChange={(event) =>
            dispatch({
              type: 'UPDATE_CONFIG_FIELD',
              payload: { field: 'paperInstructions', value: event.target.value },
            })
          }
        />
      )}
      <div className="mst-structure-toolbar">
        {showAll && (
          <div>
            <Button size="small" onClick={() => setExpanded(questions.map((q) => q.id))}>
              Expand all
            </Button>
            <Button size="small" onClick={() => setExpanded([])}>
              Collapse all
            </Button>
          </div>
        )}
      </div>
      <div className="mst-question-workspace mst-extraction-workspace">
        <QuestionNavigator items={navItems} selected={showAll ? null : activeId} onSelect={selectQuestion}>
          <Button
            fullWidth
            size="small"
            variant={showAll ? 'contained' : 'outlined'}
            aria-pressed={showAll}
            sx={{ mb: 1 }}
            onClick={() => {
              setShowAll(true);
              setExpanded(questions.map((q) => q.id));
            }}
          >
            See all
          </Button>
        </QuestionNavigator>
        <div>
          {config.sections.map(
            (section, sectionIndex) =>
              (showAll || !questions.length || section.questions.some((q) => q.id === activeId)) && (
                <section className="mst-sr-section" key={section.id}>
                  <h3>
                    Section {sectionIndex + 1} · {section.title}{' '}
                    <span className="mst-count">{section.questions.length}</span>
                  </h3>
                  <div className="mst-sr-list">
                    {section.questions
                      .filter((q) => showAll || q.id === activeId)
                      .map((q) => {
                        const open = expanded.includes(q.id);
                        const notes = at.get(q.id) ?? [];
                        const label = labels[questions.findIndex((item) => item.id === q.id)];
                        const name = questionName(label);
                        // The AI drafted this question's answer and marking criteria (SOT-6.2).
                        const drafted = q.markingBasis?.provenance === 'generated';
                        return (
                          <div className="mst-sr-q" key={q.id}>
                            <button
                              type="button"
                              className="mst-extracted-toggle"
                              onClick={() => toggle(q.id)}
                              aria-expanded={open}
                              aria-controls={`extracted-${q.id}`}
                              aria-label={`${name}: ${q.text || 'Untitled'}${drafted ? ' (AI draft)' : ''}${needs.has(q.id) ? ' (Needs review)' : ''}`}
                            >
                              <span
                                className="mst-question-num"
                                data-note={needs.has(q.id) ? 'true' : undefined}
                                aria-hidden="true"
                              >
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
                                  <MaxScoreField
                                    value={q.maxScore}
                                    onChange={(value) => update(section.id, q.id, 'maxScore', value)}
                                    disabled={disabled}
                                  />
                                  <IconButton
                                    aria-label={`Remove ${name}`}
                                    disabled={disabled}
                                    onClick={() =>
                                      dispatch({
                                        type: 'REMOVE_QUESTION',
                                        payload: { sectionId: section.id, questionId: q.id },
                                      })
                                    }
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </div>
                                <MathInputWithPreview
                                  fullWidth
                                  multiline
                                  minRows={2}
                                  label="Question"
                                  value={q.text || ''}
                                  onChange={(event) => update(section.id, q.id, 'text', event.target.value)}
                                  disabled={disabled}
                                />
                                <div className="mst-form-row">
                                  <MathInputWithPreview
                                    fullWidth
                                    multiline
                                    minRows={2}
                                    label="Model answer"
                                    value={q.answer || ''}
                                    onChange={(event) => update(section.id, q.id, 'answer', event.target.value)}
                                    disabled={disabled}
                                  />
                                  <MathInputWithPreview
                                    fullWidth
                                    multiline
                                    minRows={2}
                                    label="Marking scheme"
                                    placeholder="What earns the marks (optional)"
                                    value={q.rubric || ''}
                                    onChange={(event) => update(section.id, q.id, 'rubric', event.target.value)}
                                    disabled={disabled}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                  <Button
                    size="small"
                    startIcon={<AddIcon />}
                    disabled={disabled}
                    onClick={() => dispatch({ type: 'ADD_QUESTION', payload: { sectionId: section.id } })}
                  >
                    Add a question
                  </Button>
                </section>
              )
          )}
        </div>
      </div>
    </div>
  );
}
