// What the server is asked to make for a child (Phase 1.71): the wish that every page sends through making.js, and the same
// wish again from something that exists. Plain functions, tested in tests/familyChoices.test.mjs.
// Area: family

import { sourceOf } from '../photo/fileWords.js';
import { ANSWERS } from './choiceRules.js';

/**
 * `materialIds`: the photo's; or a `topic` in the parent's words. `focus`: what's still hard. `from`: the check or quiz
 * it comes from. `level`: Easy, Standard or Challenge ("a bit harder"). `answerKinds`: pick, short and long, for a test.
 * `chapters`: "entry/chapter" ids from "Books" or "Topics"; then a `topic` may be empty. Without a `count`, making.js
 * gives the child's usual one (helps.js).
 */
export function wish({
  kind,
  materialIds = [],
  topic = '',
  focus = '',
  from = '',
  level = 'Standard',
  count,
  answerKinds = [],
  chapters = [],
}) {
  const photo = materialIds.length > 0;
  const inOrder = ANSWERS.map(({ value }) => value).filter((value) => answerKinds.includes(value));
  return {
    kind,
    ...(count ? { count } : {}),
    basis: photo ? 'materials' : 'topic',
    materialId: photo ? materialIds[0] : null,
    materialIds,
    topic: photo ? '' : topic.trim(),
    focus: focus.trim().slice(0, 1500), // letters, as many as the server takes
    difficulty: level,
    madeFrom: 'section',
    ...(kind === 'test' ? { answerKinds: inOrder } : {}), // the server refuses them for anything else
    ...(from ? { fromActivityId: from } : {}),
    ...(chapters.length ? { chapters } : {}),
  };
}

/**
 * About the child's newest topic, as Home's answer has it: from all files of the thing that showed it, as Home's own card
 * makes it, because some of it stands nowhere else.
 */
export const aboutNewest = ({ topic, topicFrom } = {}) => ({
  topic: topic ?? '',
  focus: topic ?? '',
  materialIds: topicFrom?.materialIds,
  from: topicFrom?.activityId,
  chapters: topicFrom?.chapters,
});

/**
 * "Make another one like this": the same wish from the server's view of something that exists (follow-up, design C6). It
 * takes over how many, how hard, which answers, the topic or the files, what it was about in them, and the chapters.
 */
export function wishLike(thing) {
  const { id, kind, count, difficulty, answerKinds, focus, settings } = thing;
  const { materialIds, chapters, title } = sourceOf(thing);
  return wish({
    kind,
    count,
    level: difficulty || undefined,
    answerKinds: answerKinds ?? [],
    materialIds,
    topic: settings?.topic || title,
    focus: focus || '',
    from: id,
    chapters,
  });
}
