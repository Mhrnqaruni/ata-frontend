// A quiz with no title yet (Phase 1.73, step 6.1; design.md 12.4): a draft is kept from its first question on, under a
// name of ours, since the server keeps no quiz without one; the title field stays empty, and Finish still asks for it.
// Area: quizzes

export const UNTITLED = 'Untitled quiz';

const typed = (title) => String(title ?? '').trim();

/** The name a quiz is saved under, and has wherever a name stands: its title, or ours while it has none. */
export const nameOf = (title) => typed(title) || UNTITLED;

/** Whether a quiz from the server still has our name. Only a draft can: a quiz in use keeps whatever it's called. */
export const isUntitled = (quiz) => quiz.status === 'draft' && typed(quiz.title) === UNTITLED;

/** The title for the editor's field: empty while the quiz has only our name. */
export const titleIn = (quiz) => (isUntitled(quiz) ? '' : quiz.title || '');

// Whether anything has been written in a question: its text, or an answer typed before it.
const hasWords = (question) => [question.question_text, ...(question.options ?? [])].some((text) => typed(text));

/**
 * Whether a draft is saved: once it has a title or a question with words in it, and from then on whatever is taken out
 * of it again. A new form with neither is never saved, so opening "Create quiz" leaves nothing in the list.
 */
export const isKept = (quiz) => Boolean(quiz.id || typed(quiz.title) || quiz.questions?.some(hasWords));
