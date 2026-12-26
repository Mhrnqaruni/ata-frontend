// What the cards, story, mind map and explanation pages show (Phase 1.71, design B8, B13): plain functions, so that an
// old result with parts missing still shows whole.
// Area: family

import { sourceOf } from '../photo/fileWords.js';
import { rowTitle } from '../work/workWords.js';

const AS_LISTED = { learn: 'explanation' }; // the lists' word for a kind
const FILE_NAME = /\.(jpe?g|png|webp|heic|pdf)$|^(img|dsc|pxl|screenshot)[_ -]?\d/i;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** The topic of a thing, never a file's name; '' when nobody gave it one. */
export function aboutOf(activity) {
  const title = text(activity.result?.title) || text(activity.title);
  return FILE_NAME.test(title) ? '' : title || text(activity.settings?.topic);
}

/** The page's title, as the lists name it: "Cards: 7 times table", the parent's own name, or "Story from 12 December". */
export const titleOf = (activity, now = new Date()) =>
  rowTitle(
    {
      kind: AS_LISTED[activity.kind] ?? activity.kind,
      title: aboutOf(activity),
      ownName: activity.ownName,
      at: activity.finishedAt || activity.createdAt,
    },
    now
  );

/** "Make a quiz about it": what to ask for, or null when there is nothing to make it from. */
export function quizAbout(activity) {
  const { materialIds, chapters, title: about } = sourceOf(activity, aboutOf(activity));
  // from chapters: they and the parent's own words say what it's about
  if (chapters.length)
    return { kind: 'quiz', materialIds, chapters, topic: activity.settings?.topic ?? '', focus: activity.focus ?? '' };
  if (!materialIds.length && !about) return null;
  return { kind: 'quiz', materialIds, topic: about, focus: materialIds.length ? about : '' };
}

/**
 * The cards that can be shown, each with the id its mark is saved under; one without both sides is left out. The server counts
 * them the same way for the chat, and a map's branches, too (made_parts.py): what changes here changes there.
 */
export const cardsOf = (result) =>
  (result?.cards ?? [])
    .map((card, n) => ({
      id: card?.id || `c${n + 1}`,
      front: text(card?.front),
      back: text(card?.back),
      why: text(card?.explanation),
    }))
    .filter((card) => card.front && card.back);

/** Where the deck stands, from what was saved: this round's cards, the card now, and what wasn't known. */
export function deckView(cards, saved) {
  const ids = cards.map((card) => card.id);
  const kept = (saved.order ?? ids).filter((id) => ids.includes(id));
  const round = kept.length ? kept : ids;
  const i = Math.max(0, Math.min(saved.index || 0, round.length - 1));
  const missed = ids.filter((id) => saved.ratings?.[id] === 'practise');
  return { round, i, card: cards[ids.indexOf(round[i])], missed, finished: Boolean(saved.finished) };
}

/** The cards as the chat beside them needs them (chat/useAskAbout.jsx). Their backs stay out: the child sits there, too. */
export const cardRows = (cards, { ratings }) =>
  cards.map(({ id, front }, n) => ({
    number: n + 1,
    state: '',
    question: front,
    isHard: ratings?.[id] === 'practise',
  }));

/** What a press on "Kai knew it" (got_it) or "Not yet" (practise) saves. */
export function rated(view, saved, value) {
  const last = view.i >= view.round.length - 1;
  return {
    ratings: { ...saved.ratings, [view.round[view.i]]: value },
    index: last ? view.i : view.i + 1,
    finished: last,
  };
}

/** The end of the deck: the result as the page's title, a line under it, and the words of the one main button. */
export function deckEnd(all, missed, name) {
  if (!missed) {
    const title = all === 1 ? `${name} knew it` : `${name} knew all ${all}`;
    return { title, line: `Well done, ${name}!`, button: 'That’s enough for today' };
  }
  const button = missed === 1 ? 'Practise the one that was hard' : `Practise the ${missed} that were hard`;
  if (missed === all) return { title: `These are new to ${name}`, line: 'That’s fine.', button };
  return { title: `${name} knew ${all - missed} of ${all}`, line: '', button };
}

/** A save that failed is only said; two phones that clash are the one thing to press for. */
export const savingNote = ({ error, conflict }) => (error ? { words: error, press: Boolean(conflict) } : null);

/** A story's parts that have words. */
export const storyOf = (result) => (result?.story ?? []).map((part) => text(part?.text)).filter(Boolean);

/** A map's branches and their ideas: strings, or { label, explanation, children } as old maps may have them. */
export const ideasOf = (list) =>
  (list ?? [])
    .map((raw) =>
      typeof raw === 'string'
        ? { label: text(raw), why: '', ideas: [] }
        : { label: text(raw?.label || raw?.title), why: text(raw?.explanation), ideas: ideasOf(raw?.children) }
    )
    .filter((idea) => idea.label || idea.why || idea.ideas.length);
