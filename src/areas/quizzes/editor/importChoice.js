// What the Import with AI window's form holds and sends (Phase 1.52 S4.6; design §3.4), with no UI: its starting choices,
// whether they can run, the body of an import from a library file, and what a refusal says. Pure, so tested.
// Area: quizzes

import { PICK } from '../../shared_library/importWords';
import { PAGE_CAP } from '../../shared_library/pageRules';
import { IMPORT } from './words';

export const WRITABLE = ['multiple_choice', 'true_false', 'short_answer']; // AI writes no polls

/** What the form starts with: the questions-and-answers worksheet, a few multiple-choice questions at medium. */
export const importDefaults = () => ({
  text: '',
  kind: 'questions_and_answers',
  grade: '',
  count: 10,
  types: ['multiple_choice'],
  level: 'medium',
});

/** Teaching material needs at least one kind of question for AI to write. */
export const typesOk = (choice) => choice.kind !== 'lecture_material' || choice.types.length > 0;

/** How many questions AI was asked to write; 0 for a teacher's own, which are as many as the paper has. */
export const askedFor = (choice) => (choice.kind === 'lecture_material' ? choice.count : 0);

/**
 * The body of POST /api/shared-library/files/{id}/quiz-questions (SOT-4): `pages` ("41-60") only for a long PDF. The
 * names are SOT-4's; the year, the types and the difficulty are what the worksheet form sends as well, and only for
 * teaching material, as there.
 */
export function importBody(choice, pages) {
  const material = choice.kind === 'lecture_material';
  const body = { document_type: choice.kind };
  if (pages) body.pages = pages;
  if (choice.grade.trim()) body.grade_level = choice.grade.trim();
  if (material) {
    body.question_count = choice.count;
    body.question_types = choice.types;
    body.difficulty = choice.level;
  }
  if (choice.text.trim()) body.instructions = choice.text.trim();
  return body;
}

const FALLBACK = "Couldn't read that. Try again in a minute.";
const CODE_WORDS = {
  AI_BUSY: IMPORT.busy, // 429
  PAGES_REQUIRED: PICK.tooManyPages(PAGE_CAP), // design.md §3.4: both page refusals say "Choose up to 20 pages."
  TOO_MANY_PAGES: PICK.tooManyPages(PAGE_CAP),
  NOT_IMPORTABLE: PICK.onlyPdfAndPictures,
  TOO_MANY_QUESTIONS: PICK.tooManyQuestions,
};
const codeOf = (failure) => failure?.response?.data?.code || '';

/** Whether the server wants pages named (or fewer of them): the Pages boxes show even if the file's count didn't say. */
export const asksForPages = (failure) => ['PAGES_REQUIRED', 'TOO_MANY_PAGES'].includes(codeOf(failure));

/**
 * What a refused import says: AI busy, the file gone, a page or question rule, else the server's own sentence
 * (IMPORT_FAILED's detail is its public words) or a plain fallback.
 */
export function importWords(failure) {
  const status = failure?.response?.status;
  const detail = failure?.response?.data?.detail;
  if (CODE_WORDS[codeOf(failure)]) return CODE_WORDS[codeOf(failure)];
  if (status === 429 || /RESOURCE_EXHAUSTED/.test(String(detail ?? failure?.message ?? ''))) return IMPORT.busy;
  if (status === 404) return PICK.gone;
  return typeof detail === 'string' && detail ? detail : FALLBACK;
}
