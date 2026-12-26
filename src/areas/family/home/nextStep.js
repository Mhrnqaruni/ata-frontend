// The one next thing on Home (Phase 1.71, design B2, C10): which of the server's steps is shown, and where its button
// leads. The server decides the step without an AI; its words are in cardWords.js.
// Area: family

import { EXPLAIN_THIS } from '../ask/talkRules.js';
import { familyPath, itemPath } from '../familyPaths.js';
import { isolated } from '../work/workWords.js';
import { hasCard, nextTopic, stepCard, topicOf } from './cardWords.js';

/** What a step is about, by its id: a test that was handed in stands for its newest marking. */
export const idOf = ({ marking, activityId }) => marking ?? activityId;

// What's ready and not opened here comes first; when all of it was opened, `then` says what comes instead.
function firstStep({ step, ready: list, then }, opened) {
  if (step?.row === 'making') return step;
  const waiting = list?.length ? list : step?.row === 'ready' ? [step] : [];
  const fresh = waiting.find((item) => !opened.has(idOf(item)));
  return fresh ?? (waiting.length ? then : step) ?? null;
}

// A serious thing is shown until it's opened and then left alone; a piece of writing has nothing to practise.
function leftAlone({ row, serious, writing }) {
  if (serious) return !['ready', 'making'].includes(row);
  return !!writing && !['ready', 'making', 'failed', 'onemore', 'today'].includes(row);
}

/**
 * The step Home shows, or null. `opened` holds the ids opened on this device; `later(step)` says whether the parent
 * pressed "Later" on it today.
 */
export function nextStep(home, { opened = new Set(), later = () => false } = {}) {
  const step = home ? firstStep(home, opened) : null;
  return step && hasCard(step.row) && !leftAlone(step) && !later(step) ? step : null;
}

// "Practise this with Kai": a quiz about what the card promises, from all the same files and chapters, or null when
// there's nothing to make it from. After all was right, what comes next is something new: it isn't in them, so its name
// has to do.
function quizWish(step, { level }, home) {
  const next = nextTopic(step);
  const isNew = next && step.right === step.of;
  const materialIds = isNew ? [] : (step.materialIds ?? []);
  const chapters = isNew ? [] : (step.chapters ?? []);
  // the title of a thing from chapters is their names, not a topic of its own
  const topic = next || (chapters.length ? '' : topicOf(step) || home?.topic?.trim() || '');
  if (!materialIds.length && !chapters.length && !topic) return null;
  return {
    kind: 'quiz',
    materialIds,
    ...(chapters.length ? { chapters } : {}),
    topic,
    focus: next || topicOf(step),
    from: step.activityId,
    level,
  };
}

/**
 * What the card's button does: { to, state? } opens a page, { wish } makes a quiz at once, { again } tries the same
 * thing once more. "See how" and "Show me how" open the thing with its chat, which asks `state` (chat/useAskAbout.jsx).
 */
export function stepTarget(step, action, { childId, home }) {
  const open = { to: itemPath(childId, step.kind, step.activityId) };
  const chat = (state) => ({ to: `${open.to}?chat`, state });
  if (action.act === 'again') return { again: step.activityId };
  if (action.act === 'help') return chat({ ask: EXPLAIN_THIS, isGap: true });
  if (action.act === 'explain') return chat({ ask: action.ask });
  if (action.act !== 'quiz') return open;
  const wish = quizWish(step, action, home);
  return wish ? { wish } : { to: familyPath(childId, 'practise') }; // let the parent choose what it's about
}

// What the card's button is about: the topic of the quiz it makes, or of the thing it opens. A homework is only looked at.
function offeredBy(step, child, home) {
  const { action } = stepCard(step, child);
  if (!action) return '';
  const { wish } = stepTarget(step, action, { childId: child.id, home });
  if (wish) return wish.focus || wish.topic;
  return step.kind === 'homework' && action.act !== 'explain' ? '' : topicOf(step);
}

/**
 * "How Ben is doing": the topics that he can do and those to practise more, { can, more }. One that the button on top
 * offers stands in neither: said twice it's a riddle, and "Ben can do this" beside "Practise this" a contradiction (K17).
 */
export function doingOf(home, step, child) {
  const offered = step ? offeredBy(step, child, home).toLowerCase() : '';
  const others = (list = []) => list.filter(({ title }) => title && title.toLowerCase() !== offered);
  return { can: others(home.can), more: others(home.more) };
}

/** "Last time" never names a serious thing: the next person who holds the phone must not find it. */
export const lastOnes = (home) => (home.last ?? []).filter((item) => !item.serious);

/** One blue thing per page: the card's button when the card has one, otherwise the photo. */
export const photoIsFirst = (step) => !step || step.row === 'today';

/** A child with nothing yet: the greeting, no card, no list, and the quiet line for teachers. */
export const nothingYet = (home) => !home.step && !home.then && !home.ready?.length && !home.last?.length;

/** Home's title; the first time it greets the parent by their first name. */
export function homeTitle(name, { first = false, fullName = '' } = {}) {
  const parent = (fullName ?? '').trim().split(/\s+/)[0];
  const need = `What does ${isolated(name)} need?`;
  return first && parent ? `Hello ${isolated(parent)}. ${need}` : need;
}
