// The AI's notes on a paper and its key, sorted for "Check the questions": each once, at its question or above the list,
// and none that only repeats that the key has no answer (Phase 1.70, A3). Also what the AI wrote, and what is missing.
// Area: assessments

import { pattern } from '../../utils/oldPhones.js';
import { ownLabels, questionLabels, questionName, shortLabel } from '../../utils/questionLabels.js';

const blank = (value) => !String(value ?? '').trim();
const questionsOf = (config) => config.sections.flatMap((section) => section.questions);
const offers = (note) => (note.alternatives ?? []).some(Boolean); // other readings
// MST's own line in readings from before the follow-up. The box "need a model answer" says it.
const OLD_LINE = 'No readable answer was found for this question in the uploaded key.';

export const ANY_TITLE = 'Check this question';
export const LEFT_EMPTY = "The AI couldn't write this answer"; // its reason why
const TITLES = {
  text: 'Check the question',
  answer: 'Check the model answer',
  rubric: 'Check the marking scheme',
  maxScore: 'Check the marks',
};

function titleOf(note, open) {
  if (note.document !== 'draft') return TITLES[note.field] ?? ANY_TITLE;
  return open ? LEFT_EMPTY : "Check the AI's answer";
}

// Where the note is about: "Answer key, page 1", "Question paper, file 2, page 3".
function placeOf(note, hasKey) {
  if (note.document === 'draft') return '';
  const file = note.document === 'answer_key' && hasKey ? 'Answer key' : 'Question paper';
  return [file, note.fileIndex > 1 && `file ${note.fileIndex}`, note.page && `page ${note.page}`]
    .filter(Boolean)
    .join(', ');
}

// Whether a note names a reading itself, as a word of its own: "4" isn't in "14" or "4.5".
function names(note, reading) {
  const literal = reading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const alone = pattern(
    () => new RegExp(`(?<![\\p{L}\\p{N}]|\\d[.,])${literal}(?![\\p{L}\\p{N}]|[.,]\\d)`, 'u'),
    () => new RegExp(`${literal}(?![\\p{L}\\p{N}]|[.,]\\d)`, 'u')
  );
  return alone.test(note);
}

// The other readings to show under a note: each once, without those in its own words.
const readingsOf = (note) => [...new Set(note.alternatives ?? [])].filter((r) => r && !names(note.note, r));

/**
 * `config`: the questions as they are on the page. `reading`: the reading's own result, so typing an answer never brings
 * a hidden note back.
 *
 * Returns `labels` (the questions' short names), `at` (a question's id → its notes), `whole` (the notes about a whole file:
 * `paper`, `key`, `draft`), and places in the list, 0 first: `missing` (nothing to mark by), `written` (by the AI, where
 * the key has no answer) and `noted` (a note stands there). `tried`: the AI was asked and couldn't write everything.
 * `hasKey`: a key was read.
 */
export function readingNotes(config, reading) {
  const questions = questionsOf(config);
  const own = ownLabels(questions);
  const readAs = new Map(questionsOf(reading?.sections ? reading : config).map((q) => [q.id, q]));
  const was = (q) => readAs.get(q.id) ?? q;
  const left = new Set(config.referenceMissing ?? []);
  // Nothing to mark by: no answer, and no scheme or only the remark that the AI called too little.
  const unmarkable = ({ id, answer, rubric }) =>
    blank(answer) && (blank(rubric) || (left.has(id) && rubric === was({ id }).rubric));
  const byAi = (q) => was(q).markingBasis?.provenance === 'generated';
  const open = (q) => unmarkable(was(q));
  const hasKey = Boolean(config.extractionReview?.answerKeyDocumentType);

  // From the key, about an answer that it doesn't give: the boxes above the list say that already.
  const repeats = (note, q) =>
    note.document === 'answer_key' &&
    !['text', 'maxScore'].includes(note.field) &&
    !offers(note) &&
    (byAi(q) || open(q) || (note.field === 'answer' && blank(was(q).answer)));
  // The key has an answer there, but it can be read in two ways.
  const twoWays = (note) => note.document === 'answer_key' && note.field !== 'maxScore' && offers(note);

  const at = new Map();
  const whole = { paper: [], key: [], draft: [] };
  for (const note of config.extractionReview?.issues ?? []) {
    const label = shortLabel(note.questionLabel, '');
    const same = questions.filter((q, i) => (note.questionId ? q.id === note.questionId : label && own[i] === label));
    const q = same.length === 1 ? same[0] : null;
    const removed = note.questionId && !q;
    if (removed || note.note === OLD_LINE || (q && repeats(note, q))) continue;
    const shown = {
      ...note,
      title: titleOf(note, q && open(q)),
      place: placeOf(note, hasKey),
      readings: readingsOf(note),
    };
    if (q) at.set(q.id, [...(at.get(q.id) ?? []), shown]);
    else {
      const file = note.document === 'draft' ? 'draft' : note.document === 'answer_key' && hasKey ? 'key' : 'paper';
      const named = label && file !== 'draft'; // the drafting AI names the question in its own words
      whole[file].push(named ? { ...shown, note: `${questionName(label)}: ${note.note}` } : shown);
    }
  }

  const places = questions.map((_, place) => place);
  const missing = places.filter((place) => unmarkable(questions[place]));
  const others = places.filter((place) => !missing.includes(place));
  return {
    labels: questionLabels(questions),
    at,
    whole,
    missing,
    written: others.filter((place) => byAi(questions[place]) && !at.get(questions[place].id)?.some(twoWays)),
    noted: others.filter((place) => at.has(questions[place].id)),
    tried: config.referenceStatus === 'needs_review',
    hasKey,
  };
}
