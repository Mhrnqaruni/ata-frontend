// A child's name or a topic inside an English sentence (Phase 1.71), so that every parent page says it the same way.
// Area: family

export const RIGHT_TO_LEFT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/** A name or a topic inside an English sentence: a right-to-left one is set apart, so the sentence stays in order. */
export const isolated = (text) => (RIGHT_TO_LEFT.test(text) ? `\u2068${text}\u2069` : text);

const RIGHT_WORDS = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]+( [\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]+)*/g;
const FORMULAS = /\$[^$]*\$/g;

/** Which way a text runs: as most of its words do. An English one may begin with a name in Persian letters, and
 *  dir="auto" goes by the first letter. */
export function directionOf(text) {
  const plain = String(text ?? '').replace(FORMULAS, ' '); // a formula has letters of its own
  const words = plain.match(/\S*\p{L}\S*/gu) ?? [];
  return words.filter((word) => RIGHT_TO_LEFT.test(word)).length * 2 > words.length ? 'rtl' : 'ltr';
}

const wordsIn = ({ value = '', children = [], properties }) =>
  /\b(katex|pa-sum)\b/.test(properties?.className) ? '' : value + children.map(wordsIn).join('');
/** The same for a piece of an AI's Markdown, as react-markdown hands it on. */
export const directionIn = (node) => directionOf(wordsIn(node));

/** An English text with every name in right-to-left letters set apart, so that a number behind it stays behind it. */
export const inOrder = (text) =>
  directionOf(text) === 'rtl'
    ? text
    : text.replace(new RegExp(`${FORMULAS.source}|${RIGHT_WORDS.source}`, 'g'), (one) =>
        one.startsWith('$') ? one : isolated(one)
      );

/** Straight quotes in pairs, as a book prints them. Only for what a parent says to a child, and on paper: elsewhere they
 *  may stand for inches. */
export const curly = (line) => line.replace(/"([^"]*)"/g, '“$1”');

// Words that are surely ordinary get a small letter; a name such as "Romans" or "Egypt" keeps its capital.
const ORDINARY = new Set(
  (
    'A Adding Addition Adjectives Adverbs Algebra Amount Amounts And Angles Answering Area Averages Avoiding ' +
    'Balancing Bottom Brackets Breathing By Calculating Capital Carbon Changing Checking Choosing Commas ' +
    'Comparing Converting Counting Decimal Decimals Denominator Denominators Describing Different Digit Digits ' +
    'Dividing Division Doubling Drawing Energy Equations Equivalent Everyday Expanding Explaining Factors Facts ' +
    'Finding Food For Fraction Fractions Freezing From Full Giving Graphs Grouping Halves Halving How In Inside ' +
    'Irregular Keeping Knowing Leaf Leaves Length Letters Like Long Marks Measuring Missing Mixed Money Multiples ' +
    'Multiplication Multiplying Naming Negative Nouns Number Numbers Numerator Of Ordering Parts Percentages ' +
    'Perimeter Phonics Photosynthesis Place Plant Plants Plurals Positive Problems Punctuation Putting Question ' +
    'Rates Ratio Reading Reasons Recalling Remembering Respiration Rounding Same Saying Science Scientific ' +
    'Sentences Sequences Shapes Sharing Short Showing Simple Simplifying Solving Sorting Speech Spelling Spotting ' +
    'Stops Subtracting Subtraction Symmetry Table Tables Taking Telling Temperature Tenses The Time Times To Top ' +
    'Units Unlike Using Value Verbs Volume Weight What When Whole Why With Word Words Working Writing'
  ).split(' ')
);

/** A title in the middle of a sentence: "5 questions about adding fractions". Anything unsure stays as written. */
export function inSentence(title = '') {
  const words = title.trim().split(/\s+/);
  const ordinary = (word) => ORDINARY.has(word.replace(/[,:]$/, ''));
  const sure = words.every((word) => ordinary(word) || !/^\p{Lu}/u.test(word));
  return isolated(sure ? words.map((word) => (ordinary(word) ? word.toLowerCase() : word)).join(' ') : title.trim());
}
