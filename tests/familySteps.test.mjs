// Which words of an AI are numbered steps (follow-up 3.3b): right ones, and the ones that only look like it.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';

import { findSteps } from '../src/areas/family/ui/steps.js';

const list = (steps, before = '', after = '') => ({ before, steps, after });

// [what the AI wrote, what's read out of it]
const STEPS = [
  ['1. Find the lines.\n2. Count them.', list(['Find the lines.', 'Count them.'])],
  ['1. Find the lines. 2. Count them.', list(['Find the lines.', 'Count them.'])],
  [
    '1. Look at the bottom numbers. Both are 8.\n2. Add the top numbers. $2 + 3 = 5$.\n3. The bottom number stays 8.',
    list([
      'Look at the bottom numbers. Both are 8.',
      'Add the top numbers. $2 + 3 = 5$.',
      'The bottom number stays 8.',
    ]),
  ],
  [
    '1. Look at the bottom numbers. Both are 8. 2. Add the top numbers. 2 + 3 = 5. 3. So it is 5/8.',
    list(['Look at the bottom numbers. Both are 8.', 'Add the top numbers. 2 + 3 = 5.', 'So it is 5/8.']),
  ],
  [
    'Let’s do it in small steps:\n1. Find.\n2. Count.\nWell done!',
    list(['Find.', 'Count.'], 'Let’s do it in small steps:', 'Well done!'),
  ],
  ['Do it like this: 1. Find. 2. Count.', list(['Find.', 'Count.'], 'Do it like this:')],
  ['We start here. 1. Find. 2. Count.', list(['Find.', 'Count.'], 'We start here.')],
  ['**1.** Find the lines.\n**2.** Count them.', list(['Find the lines.', 'Count them.'])],
  ['1. Find.\n\n2. Count.\r\n3. Add.', list(['Find.', 'Count.', 'Add.'])],
  ['1. Find the lines.\nThe long ones.\n2. Count them.', list(['Find the lines. The long ones.', 'Count them.'])],
  ['1. How many is that? 2. Count again! 3. Now add.', list(['How many is that?', 'Count again!', 'Now add.'])],
  ['1. Count to 2. 2. Add 3.', list(['Count to 2.', 'Add 3.'])],
  ['1. Say “two.” 2. Say “three.”', list(['Say “two.”', 'Say “three.”'])],
  [
    '1. Think of 2.5 litres. 2. Pour 1.5 litres more. 3. That makes 4.',
    list(['Think of 2.5 litres.', 'Pour 1.5 litres more.', 'That makes 4.']),
  ],
  ['1. اقرأ السؤال.\n2. اجمع الأعداد.', list(['اقرأ السؤال.', 'اجمع الأعداد.'])],
  ['1. a\n2. b\n3. c\n4. d\n5. e\n6. f\n7. g\n8. h\n9. i\n10. j', list([...'abcdefghij'])],
];

const NONE = [
  'It is 2.5 km to the school. It is 3.5 km back.',
  'Work it out: 3. 5 + 2 = 10.',
  'Question 1. What is 2 + 2? Question 2. What is 3 + 3?',
  'Question 1. What is 2 + 2?\nQuestion 2. What is 3 + 3?',
  '1. Find the lines.',
  '1. Find the lines.\nThen count them.',
  '2. Add them.\n3. Count them.',
  '2. Add them. 3. Count them.',
  'The answer is 1. 2 comes next.',
  'Look at page 1. Then go to page 2.',
  '1. Pick a number, e.g. 2. Then add 3.',
  '1.Find\n2.Count',
  '1. Find.\n3. Count.',
  'A plain sentence, and nothing else.',
  '',
  undefined,
  null,
];

test('steps are lines, or follow the end of a sentence', () => {
  for (const [text, found] of STEPS) assert.deepEqual(findSteps(text), found, text);
});

test('everything else stays a paragraph', () => {
  for (const text of NONE) assert.equal(findSteps(text), null, String(text));
});
