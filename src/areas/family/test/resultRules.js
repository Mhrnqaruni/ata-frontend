// What the result of a test shows, and when (Phase 1.71's follow-up, design C7): plain functions, tested in
// tests/familyTestResult.test.mjs. The marks are the server's; after the parent's word it sends all of them anew.
// Area: family

import { forChild } from '../familyWords.js';
import { unbroken } from '../library/libraryRules.js';
import { sourceOf } from '../photo/fileWords.js';
import { headOf } from '../result/headRules.js';
import { field, ourField } from '../result/segments.js';
import { isolated } from '../ui/inSentence.js';
import { seriousTitle } from '../ui/seriousWords.js';
import { isHard, percentOf, rowOf, topicOf } from '../work/workWords.js';

const NOT_SURE = 'We’re not sure yet';
const marksWord = (count) => (count === 1 ? 'mark' : 'marks');
const lines = (text) =>
  String(text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** all, some or none of its marks; open: the parent decides; out: the parent couldn't tell either. */
export function outcomeOf(got, marks) {
  if (got === null) return 'open';
  if (got === 'out') return 'out';
  return got >= marks ? 'all' : got ? 'some' : 'none';
}

// Which of the cards of result/segments.js a question is. What nobody wrote isn't wrong, and what's left out is neither.
const CARDS = { all: 'right', some: 'some', open: 'unsure', out: 'none' };
export const cardOf = ({ state, wrote }) => CARDS[state] ?? (wrote ? 'not' : 'none');

/** What stands first in the opened card when there's nothing to read of the child's; ResultDecide has its own words. */
export const noteOf = ({ state, wrote, unread }) =>
  wrote || state === 'open' ? '' : unread ? 'We couldn’t read it.' : 'No answer.';

/** What the child wrote and our answer, for the question's card; ResultDecide has its own, too. */
export function fieldsOf(row, name) {
  const { state, wrote, picked, ours } = row;
  if (state === 'open') return [];
  const card = cardOf(row);
  // The child's own is the right one, or as good as ours: another beside it would only confuse.
  const isAlone = state === 'all' && (ours || wrote);
  return [...field(`${isolated(name)} ${picked ? 'picked' : 'wrote'}`, wrote, card), ...(isAlone ? [] : ourField(row))];
}

/** The question as the chat's card has it (chat/useAskAbout.jsx): without what we aren't sure of, or our answer beside one as good. */
export const askedOf = (row) => ({
  ...row,
  state: cardOf(row),
  wrote: row.state === 'open' && row.unread ? '' : row.wrote,
  answer: row.ours && ['open', 'all'].includes(row.state) ? '' : row.answer,
});

/** The mark's words: "2 of 3", or what stands there without a number. */
export const gotWords = ({ state, got, marks }) =>
  ({ open: 'You decide', out: 'Left out' })[state] ?? `${got} of ${marks}`;

// What the parent said about a question; '' when the marks are ours.
function saidOf({ byParent, got }, marks) {
  if (!byParent) return '';
  if (got === 'out') return 'You left this out.';
  if (got >= marks) return 'You counted this as right.';
  return got ? `You gave this ${got} of ${marks} marks.` : 'You counted this as not right.';
}

const SHORT_POINT = 40; // letters: longer ones, or more than two, stand in a list
/** What each mark is for: `short` in one line, as 'One for “7”, one for “cm”.', else the `points` for a list. */
export function pointWords(points = [], marks = 0) {
  if (points.length !== marks || marks < 2) return { short: '', points: [] };
  const plain = points.map((point) => point.trim().replace(/\.$/, ''));
  if (marks > 2 || plain.some((point) => point.length > SHORT_POINT)) return { short: '', points: plain };
  return { short: `One for “${plain[0]}”, one for “${plain[1]}”.`, points: [] };
}

/** Each question of the test with what the child wrote or picked, its marks and what's said about it. */
export function rowsOf({ test, result }, name) {
  const came = new Map(result.questions.map((one) => [one.id, one]));
  return test.result.questions.map((question, index) => {
    const one = came.get(question.id) ?? { answer: null, got: 0 };
    const isPick = question.kind === 'pick';
    const pick = question.options?.[one.answer?.pick]; // on paper a child may write its own words in place of a letter
    const { marks } = question;
    return {
      id: question.id,
      number: index + 1,
      question: question.text,
      marks,
      got: one.got,
      state: outcomeOf(one.got, marks),
      picked: isPick && pick !== undefined,
      wrote: (pick ?? one.answer?.text ?? '').trim(),
      unread: one.answer?.unread === true,
      answer: (isPick ? (question.options?.[question.correctIndex] ?? '') : (question.answer ?? '')).trim(),
      why: forChild(one.why || (one.ours ? '' : question.explanation) || '', name),
      ours: one.ours === true,
      byParent: one.byParent === true,
      said: saidOf(one, marks),
      points: pointWords(question.points, marks),
      skill: question.skill ?? '',
    };
  });
}

/** The circle's per cent, the title, and what stands small under it. While something is open there's no circle. */
export function headOfTest({ right, of, open, out }) {
  const left = out ? `${out} left out` : '';
  const percent = percentOf({ state: 'ready', right, of, unsure: open });
  if (!of) return { tone: 'open', percent, title: open ? NOT_SURE : 'No marks this time', lines: [left] };
  const count = `${right} of ${of} ${marksWord(of)}`;
  if (open) return { tone: 'open', percent, title: right ? `${count} so far` : 'No marks so far', lines: [left] };
  const all = of === 1 ? 'It’s right!' : of === 2 ? 'Both marks!' : `All ${of} marks!`;
  const head = headOf({ right, of }, { all, number: right ? count : 'No marks this time' });
  return { tone: head.tone, percent, title: head.title, lines: [head.number, left] };
}

/** The older result on the page of a new try (D78): its sign and its marks, as the list has them; no number if serious. */
export function lastTime({ marking, result }) {
  if (marking.serious) return { percent: null, words: seriousTitle('marked') };
  const { right, of, open: unsure } = result;
  const row = { kind: 'test', state: 'ready', right, of, unsure };
  return { percent: percentOf(row), ...rowOf(row) };
}

/**
 * How each chapter went, in the server's order: { chapter, title, percent, words, tone }. With fewer than two there's
 * nothing to tell apart (design C12).
 */
export function eachChapter({ test, result }) {
  const chapters = test.sourceChapters ?? [];
  if (chapters.length < 2) return [];
  return chapters.flatMap((chapter) => {
    const marked = result.chapters?.find(({ id }) => id === chapter.id);
    if (!marked) return [];
    const row = { kind: 'test', state: 'ready', right: marked.right, of: marked.of, unsure: marked.open };
    const title = unbroken(chapter.number ? `${chapter.number} ${chapter.name}` : chapter.name);
    return [{ chapter, title, percent: percentOf(row), ...rowOf(row) }];
  });
}

// What "Practise what was hard" is made from: of the chapters only those that lost marks or wait for them, and the files
// only when a question from them did. All of it where the test doesn't say which question was about which chapter.
function hardSource({ test, result }, rows, source) {
  const parts = test.result.questions.map(({ part }) => part);
  if (!source.chapters.length || !result.chapters || parts.includes(undefined)) return source;
  const lost = new Set(result.chapters.filter((one) => one.open || one.right < one.of).map(({ id }) => id));
  const fromFiles = rows.some(({ state, number }) => !['all', 'out'].includes(state) && parts[number - 1] === null);
  return {
    ...source,
    materialIds: fromFiles ? source.materialIds : [],
    chapters: source.chapters.filter((id) => lost.has(id)),
  };
}

/** Everything the page shows. `next` is its blue button: practise, explain, harder, or '' while nothing is clear. */
export function testView(state, name) {
  const { test, result } = state;
  const rows = rowsOf(state, name);
  const lost = rows.filter((row) => row.state === 'some' || row.state === 'none');
  const head = headOfTest(result);
  const card = (kind, topic, text) =>
    topic || text ? [{ kind, topic: topic ?? '', text: forChild(text ?? '', name) }] : [];
  const skills = [...new Set(lost.map((row) => row.skill).filter(Boolean))].join('; ');
  const source = sourceOf(test, topicOf(test.title));
  // Without a title for a topic, what was hard or what went well. Never from chapters: they say what it's about, and the
  // words that narrow it are the focus.
  const named = source.chapters.length ? '' : result.hardTopic || result.canTopic;
  const wish = (focus, level, { materialIds, chapters } = source) => ({
    kind: 'quiz',
    materialIds,
    ...(chapters.length ? { chapters } : {}),
    topic: source.title || named || '',
    focus,
    level,
    from: test.id,
  });
  return {
    ...head,
    chapters: eachChapter(state),
    rows,
    open: rows.filter((row) => row.state === 'open'),
    lost,
    cards: [
      ...card('can', result.canTopic, result.can),
      ...(lost.length ? card('more', result.hardTopic, result.hard) : []), // it goes with the last mistake
    ],
    say: lines(result.say),
    next: lost.length ? (head.tone === 'hard' ? 'explain' : 'practise') : head.tone === 'all' ? 'harder' : '',
    practise: wish(
      [result.hardTopic, result.hard].filter(Boolean).join('. ') || skills,
      isHard(result) ? 'Easy' : 'Standard',
      hardSource(state, rows, source)
    ),
    harder: wish([result.canTopic, result.can].filter(Boolean).join('. '), 'Challenge'),
  };
}
