// Lets the teacher check and edit the AI-read questions, model answers, marking scheme and marks before grading.
// Area: assessments

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import MathInputWithPreview from '../../common/MathInputWithPreview';
import QuestionNavigator from '../../common/QuestionNavigator';
import DraftQuestion from '../../../areas/assessments/DraftQuestion';
import { readingNotes } from '../../../areas/assessments/readingNotes';
import './structure-reviewer.css';

const NONE = [];

// `reading`: the reading's own result, not the edited config, so typing a model answer never brings back a note.
// `openAt`: the question it opens with and brings into view (from Review & start), else the first one, where it stands.
export default function StructureReviewer({ config, dispatch, disabled, reading, openAt = null }) {
  const questions = config.sections.flatMap((section) => section.questions);
  const questionIds = new Set(questions.map((question) => question.id));
  const { labels, at, missing } = readingNotes(config, reading);
  // Something to check there: a note, or nothing to mark by yet.
  const needs = new Set([...at.keys(), ...missing.map((place) => questions[place].id)]);
  const first = questions.find((question) => question.id === openAt) ?? questions[0];
  const [expanded, setExpanded] = useState(first ? [first.id] : []);
  const [selectedId, setSelectedId] = useState(first?.id);
  const column = useRef(null);
  useEffect(() => {
    if (openAt) column.current?.scrollIntoView({ block: 'start' });
  }, [openAt]);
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
    setExpanded((previous) => {
      const kept = previous.filter((id) => ids.has(id));
      return added.length || kept.length < previous.length ? [...kept, ...added] : previous; // a typed key changes nothing
    });
    if (added.length) {
      setSelectedId(added[added.length - 1]);
      setShowAll(false);
    }
    known.current = ids;
  }, [config.sections]);
  const toggle = useCallback(
    (id) =>
      setExpanded((previous) => (previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id])),
    []
  );
  // It works out its height at every drawing, so it's drawn only when it changes, not at every key in a question.
  const instructions = useMemo(
    () => (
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
    ),
    [config.paperInstructions, disabled, dispatch]
  );
  return (
    <div className="mst-structure-review">
      {config.paperInstructions && instructions}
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
        <div className="mst-focused-question" ref={column}>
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
                      .map((q) => (
                        <DraftQuestion
                          disabled={disabled}
                          dispatch={dispatch}
                          key={q.id}
                          label={labels[questions.findIndex((item) => item.id === q.id)]}
                          needs={needs.has(q.id)}
                          notes={at.get(q.id) ?? NONE}
                          onToggle={toggle}
                          open={expanded.includes(q.id)}
                          question={q}
                          sectionId={section.id}
                        />
                      ))}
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
