// How many questions a parent asked for in her own words, and how hard (follow-up, D61): "10 hard questions on acids". What
// isn't clear doesn't count, because what's chosen stands right below. Tested in tests/familyChoices.test.mjs.
// Area: family

const listed = (words) => words.split(' ');
const UNITS = listed(
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'
);
const TENS = listed('twenty thirty forty fifty sixty seventy eighty ninety hundred');
const MANY = 99; // more than twenty: nobody gets so many, so it doesn't matter how many
// The number stands first, or after a comma or a colon, or after one of these. So "Year 10 questions" and "World War 2
// questions" ask for no number.
const LEAD = new Set(
  listed(
    'a me us with of for about just only maybe please need needs want wants like have has do does make made give get another'
  )
);
const ENDS = /[,;:.!?–—-]$/;
// Up to three words may say what kind of questions they are ("10 easy maths questions"). None of these: there the number
// belongs to the next word, as in "7 times table questions" and "6 mark questions", or another part begins.
const NOT_BETWEEN = new Set(
  listed(
    'times digit digits step steps mark marks marker plus hour hours figure letter part way by ' +
      'a and any are as at but for from in is of on or so some than that the to was with'
  )
);
const BETWEEN = 3;
const NOUN = /^(questions?|sums|problems)(?!\p{L})/u;
const THING = /^(quiz|test|exam|assessment)(?!\p{L})/u; // "a hard test" says how hard its questions are
const HOW = new Map([
  ['easy', 'Easy'],
  ['easier', 'Easy'],
  ['hard', 'Challenge'],
  ['harder', 'Challenge'],
]);
// Up to four words before may turn it round: "not too hard questions", "please don't make hard questions" (the t).
const TURNS = new Set(listed('no not t never without too less'));
const TURNS_FROM = 4;
// And this isn't one she wishes for: "he has a hard test tomorrow", "after the hard exam".
const NOT_OURS = new Set([...TURNS, ...listed('had has got after before')]);

/** The number that `word` is, or 0. */
function numberOf(word, following = '') {
  if (/^\d{1,3}$/.test(word)) return Number(word); // four digits are a year: "2024 maths questions"
  if (TENS.includes(following) || (word !== 'twenty' && TENS.includes(word.split('-')[0]))) return MANY;
  return UNITS.indexOf(word) + 1;
}

/** Whether the questions, or this other `noun`, come right after `at`, with no more than a few words between them. */
function questionsFollow(words, at, noun = NOUN) {
  for (let next = at + 1; next <= at + 1 + BETWEEN && next < words.length; next += 1) {
    if (noun.test(words[next])) return true;
    if (NOT_BETWEEN.has(words[next]) || !/^\p{L}+$/u.test(words[next])) return false;
  }
  return false;
}

/** Whether something shortly before `at`, in the same part of the sentence, says the opposite. */
function turnedRound(words, at, by = TURNS) {
  for (let back = at - 1; back >= at - TURNS_FROM && back >= 0 && !ENDS.test(words[back]); back -= 1)
    if (by.has(words[back])) return true;
  return false;
}

function wordsOf(text) {
  const plain = text
    .toLowerCase()
    .replace(/[()]/g, ' , ')
    .replace(/(\d)-(?=question)/g, '$1 ');
  return plain.split(/[\s"“”'‘’]+/).filter(Boolean);
}

/** How many questions `text` asks for, also when that's more than there can be; null when it names no number. */
export function countTyped(text) {
  const words = wordsOf(text);
  for (const [at, word] of words.entries()) {
    const before = words[at - 1];
    if (before && !ENDS.test(before) && !LEAD.has(before)) continue;
    const number = numberOf(word, words[at + 1]);
    if (number && questionsFollow(words, at)) return number;
  }
  return null;
}

/** How hard the questions are that `text` asks for, as a level's value; null when it doesn't say, or says both. */
export function levelTyped(text) {
  const words = wordsOf(text);
  const isMeant = (at) =>
    (questionsFollow(words, at) && !turnedRound(words, at)) ||
    (questionsFollow(words, at, THING) && !turnedRound(words, at, NOT_OURS));
  const said = words.filter((word, at) => HOW.has(word) && isMeant(at));
  const levels = new Set(said.map((word) => HOW.get(word)));
  return levels.size === 1 ? [...levels][0] : null;
}
