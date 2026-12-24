// What a parent reads when a call failed (Phase 1.71, design B12): never one of the server's technical sentences.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_INTERNET, NO_ROOM, NOT_YOUR_FAULT, problemWords } from '../src/areas/family/problemWords.js';

const refused = (status, detail) => ({ response: { status, data: { detail } }, isAxiosError: true });

test('no answer is the internet; our own fault and anything unknown is never the parent’s', () => {
  assert.equal(problemWords({ isAxiosError: true }), NO_INTERNET);
  assert.equal(problemWords(new Error('a bug of ours')), NOT_YOUR_FAULT);
  assert.equal(problemWords(refused(500, 'Internal Server Error')), NOT_YOUR_FAULT);
  for (const said of ['Invalid progress flag.', 'Choose a starter topic or upload material.', undefined, [{ loc: [] }]])
    assert.equal(problemWords(refused(422, said)), NOT_YOUR_FAULT);
});

test('the refusals that a parent can do something about, in the page’s words', () => {
  const says = {
    'Please wait for the current reply.': /^Your last question is still being answered/,
    'Wait for the original reply.': /^Your last question is still being answered/,
    'Conversation changed. Refresh before sending again.': /^This changed on another page or phone/,
    'This save request has different data.': /^This changed on another page or phone/,
    'There are newer marks. Open the test again.': /^This changed on another page or phone/,
    'Choose at most 20 pages combined.': /^That’s too many pages/,
    'Choose 1 to 10 PDF, PNG or JPG files.': /^That’s too many pages/,
    'Use a readable PDF, PNG or JPG.': /^We can’t open this kind of file/,
    'Use readable, unlocked PDF, PNG or JPG files; images must total under 40 megapixels.': /^We can’t open this kind/,
    'Choose nonempty files, at most 20 MB combined.': /^This file is too big/,
    'Choose a focused topic or shorter conversation for this activity.': /^That’s a lot at once/,
    'No usable speech was recorded. Try a short recording of up to 60 seconds.': /^We didn’t hear any words/,
    'Dictation is busy or its daily limit was reached. You can keep typing.': /^We can’t listen just now/,
    'Uploads are busy. Please try again shortly.': /^Many photos are on their way/,
    "We're still reading your file. Try again in a minute.": /^We're still reading your file/,
  };
  for (const [detail, words] of Object.entries(says)) assert.match(problemWords(refused(409, detail)), words, detail);
  assert.equal(
    problemWords(refused(413, 'Material storage budget reached. Contact support before adding more books.')),
    NO_ROOM
  );
  assert.equal(problemWords(refused(413)), 'This file is too big.');
  assert.equal(problemWords(refused(404, 'Conversation not found.')), 'We can’t find this any more. Go back to Home.');
  assert.equal(problemWords(refused(429)), 'Too many tries. Try again in a few minutes.');
});

test('a file that can’t be taken: the server’s one word for it counts, whatever its sentence says', () => {
  const says = {
    FILE_PASSWORD: 'It has a password. A photo of it works, too.',
    FILE_EMPTY: 'We can’t open this one. A photo of it works, too.',
    FILE_BROKEN: 'We can’t open this one. A photo of it works, too.',
    FILE_KIND: 'We can’t open this one. A photo of it works, too.',
    FILE_BIG: 'It’s too big. Photos of the pages work, too.',
    TOO_MANY_FILES: 'Ten are the most. Take one out first.',
  };
  for (const [code, words] of Object.entries(says)) {
    const error = { response: { status: 422, data: { code, detail: 'Use a readable PDF, PNG or JPG.' } } };
    assert.equal(problemWords(error), words, code);
  }
  // A homework may have fewer pages than the files of "Practise": the reply has both numbers.
  const data = { code: 'TOO_MANY_PAGES', pages: 45, most: 20, detail: 'Choose at most 20 pages.' };
  assert.equal(problemWords({ response: { status: 422, data } }), 'That’s 45 pages. We can read 20 at a time.');
});

test('the sentences that the server writes for parents stay as they are, whatever their status', () => {
  const said = "That's all for today. You can ask for more tomorrow. Everything is saved.";
  const tests = "That's all the tests for today. You can make the next one tomorrow. A quiz still works.";
  assert.equal(problemWords(refused(409, tests)), tests);
  for (const status of [409, 429, 503]) assert.equal(problemWords(refused(status, said)), said);
});
