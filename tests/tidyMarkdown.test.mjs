// How an assistant message is tidied before it shows (Phase 1.64, R6; SOT-6, T-D1): a closing sentence after a list
// gets its own paragraph, <br> becomes a line break, and nothing else in the text is touched.
// Area: chat
import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyMarkdown } from '../src/areas/chat/tidyMarkdown.js';

test('a closing sentence straight after a list gets a blank line, so it does not join the last bullet', () => {
  assert.equal(tidyMarkdown('- a\n- b\nClosing.'), '- a\n- b\n\nClosing.');
  // Numbered and nested lists end the same way; two closing sentences get one blank line before them.
  assert.equal(tidyMarkdown('1. a\n2. b\nDone.'), '1. a\n2. b\n\nDone.');
  assert.equal(tidyMarkdown('- a\n  - b\nDone.'), '- a\n  - b\n\nDone.');
  assert.equal(tidyMarkdown('* a\n+ b\nOne.\nTwo.'), '* a\n+ b\n\nOne.\nTwo.');
  // Bold first words and figures are plain text too.
  assert.equal(tidyMarkdown('- a\n**Total:** £5'), '- a\n\n**Total:** £5');
  assert.equal(tidyMarkdown('1. a\n2024 was a good year.'), '1. a\n\n2024 was a good year.');
});

test('<br> becomes a line break, and one inside inline code or a table stays', () => {
  assert.equal(tidyMarkdown('a<br>b'), 'a\nb');
  assert.equal(tidyMarkdown('a<br/>b and c<BR />d'), 'a\nb and c\nd');
  assert.equal(tidyMarkdown('a <br> b'), 'a\nb');
  assert.equal(tidyMarkdown('line<br>\nnext'), 'line\nnext', 'a break at the end of a line adds no blank line');
  assert.equal(tidyMarkdown('write `<br>` for a break<br>then more'), 'write `<br>` for a break\nthen more');
  assert.equal(tidyMarkdown('| a | b |\n|---|---|\n| x<br>y | 2 |'), '| a | b |\n|---|---|\n| x<br>y | 2 |');
  // Inside a bullet, the break stays with the bullet.
  assert.equal(tidyMarkdown('- a<br>b\n- c'), '- a\nb\n- c');
});

test('what is left alone: fenced code, tables, quotes, headings, indented lines, nested and numbered lists', () => {
  const same = [
    '```js\n- a\nplain\n<br>\n```', // fenced code
    '~~~\n- a\nplain\n~~~',
    '- run this:\n  ```\n  - x\n  plain\n  ```\nThen done.', // a fence opened inside a list: the sentence after it
    '1. Run:\n   ```\n   x\n   ```\n2. Next',
    '```\n- a\nunclosed fence, as while an answer arrives',
    '| a | b |\n|---|---|\n| 1 | 2 |', // a table
    '- a\n| x | y |',
    '> a quote\n> goes on', // quotes
    '- a\n> a quote',
    '- a\n  continues here\n- b', // an indented continuation
    '- a\n\n  a second paragraph of a\n- b',
    '- a\n  - b\n    - c\n- d', // nested lists
    '1. a\n   - b\n2. c', // a numbered list with nesting
    '1. First\n2. Second\n3. Third',
    '- a\n## A heading', // other blocks after a list
    '- a\n---',
    '- a\n\nA sentence that already has its blank line.',
    'Plain text first.\n- a\n- b',
    'A paragraph\nof two lines.',
    '- a\nExplains a.\n- b', // plain text between two items explains the item above it
    '1. Click Save\nIt saves the draft.\n2. Click Close',
    'Costs £5 and £10 each.',
    '',
  ];
  for (const text of same) assert.equal(tidyMarkdown(text), text, JSON.stringify(text));
});

test('tidying twice changes nothing more, and anything that is not text comes back as it came', () => {
  for (const text of ['- a\n- b\nClosing.', 'a<br>b', '1. a\n  - b\nDone.\nOk.', '- a\nExplains.\n- b\nEnd.']) {
    const once = tidyMarkdown(text);
    assert.equal(tidyMarkdown(once), once, JSON.stringify(text));
  }
  assert.equal(tidyMarkdown(undefined), undefined);
  assert.equal(tidyMarkdown(null), null);
});
