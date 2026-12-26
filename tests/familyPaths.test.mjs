// Parent mode's addresses (Phase 1.37, S2.3a, S2.4; C-1; Phase 1.71, design B15): the one link helper, old addresses,
// where the child switcher goes and what this browser remembers.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  childOf,
  familyPath,
  oldAddress,
  oldLinkPath,
  safeFamilyReturn,
  switchPath,
} from '../src/areas/family/familyPaths.js';
import { currentChild, rememberPage } from '../src/areas/family/familyMemory.js';

test('familyPath builds every family address, with and without a chat', () => {
  assert.equal(familyPath('c1'), '/family/children/c1');
  assert.equal(familyPath('c1', 'notebook'), '/family/children/c1/notebook');
  assert.equal(familyPath('c1', 'notebook', '', { chat: 'k9' }), '/family/children/c1/notebook?chat=k9');
  assert.equal(familyPath('c1', 'quizzes', 'a7'), '/family/children/c1/quizzes/a7');
  assert.equal(familyPath('c1', 'notebook/explanations', 'a8'), '/family/children/c1/notebook/explanations/a8');
  assert.equal(familyPath(''), '/family');
  assert.equal(childOf('/family/children/c1/notebook'), 'c1');
  assert.equal(childOf('/family'), '');
});

test('the switcher keeps the section, and drops a result id and a chat (S2.4)', () => {
  // A list stays the same list, for the other child.
  assert.equal(switchPath('/family/children/c1/quizzes', 'c2'), '/family/children/c2/quizzes');
  // A result belongs to the old child, so its list opens.
  assert.equal(switchPath('/family/children/c1/quizzes/a7', 'c2'), '/family/children/c2/quizzes');
  assert.equal(switchPath('/family/children/c1/notebook/explanations/a8', 'c2'), '/family/children/c2/notebook');
  // The Notebook opens without the old child's chat, so the new child's latest chat shows.
  assert.equal(switchPath('/family/children/c1/notebook?chat=k9', 'c2'), '/family/children/c2/notebook');
  assert.equal(switchPath('/family/children/c1', 'c2'), '/family/children/c2');
});

test('an old-style link goes to its talk, or to the child’s Home', () => {
  assert.equal(oldLinkPath('?child=c1&chat=k9'), '/family/children/c1/ask/k9');
  assert.equal(oldLinkPath('?child=c1'), '/family/children/c1');
  assert.equal(oldLinkPath(''), '');
  assert.equal(oldLinkPath('?chat=k9'), '');
});

test('sign-in returns only to a same-site family path, kept with its query (S2.3b, C-16)', () => {
  assert.equal(safeFamilyReturn('/family/children/c1/notebook?chat=k9'), '/family/children/c1/notebook?chat=k9');
  assert.equal(safeFamilyReturn('/family'), '/family');
  for (const refused of [
    '//evil.example/family',
    'https://evil.example/family/children/c1',
    '/classes/42',
    '/familyx',
    '/family/../classes',
    '/\\evil.example',
    '',
    null,
  ])
    assert.equal(safeFamilyReturn(refused), '', String(refused));
});

test('each old address leads to the page that does its job now (design B15)', () => {
  const to = (rest, search) => oldAddress(`/family/children/c1${rest}`, search);
  for (const list of ['homework', 'activities', 'quizzes', 'flashcards', 'mind-maps', 'stories', 'profile'])
    assert.equal(to(`/${list}`), '/family/children/c1/work', list);
  assert.equal(to('/notebook'), '/family/children/c1/ask');
  assert.equal(to('/notebook', '?chat=k9'), '/family/children/c1/ask/k9');
  assert.equal(to('', '?dialog=make-quiz'), '/family/children/c1/practise');
  assert.equal(to('/quizzes', '?dialog=make-flashcards'), '/family/children/c1/practise');
  for (const dialog of ['check', 'upload', 'add-pages'])
    assert.equal(to('', `?dialog=${dialog}`), '/family/children/c1');
  assert.equal(to('/homework', '?dialog=check'), '/family/children/c1');
  assert.equal(to('', '?dialog=edit-child'), '/family/settings/children/c1');
  assert.equal(to('/profile', '?dialog=remove-child'), '/family/settings/children/c1');
  assert.equal(to('', '?dialog=something'), '/family/children/c1');
  // Pages of today stay: Home, a result (with its own windows) and an explanation from an old talk.
  assert.equal(to(''), null);
  assert.equal(to('/'), null);
  assert.equal(to('/homework/a1', '?dialog=add-pages'), null);
  assert.equal(to('/quizzes/a1', '?dialog=topics'), null);
  assert.equal(to('/notebook/explanations/a8'), null);
  assert.equal(to('/work'), null);
  assert.equal(oldAddress('/family', '?dialog=upload'), null);
});

test('the child used last is remembered on the device, not only in the tab', () => {
  const store = () => {
    const kept = new Map();
    return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  };
  const [device, tab] = [store(), store()];
  Object.assign(globalThis, { localStorage: device, sessionStorage: tab });
  rememberPage('u1', '/family/children/c2/quizzes', '');
  rememberPage('u1', '/family/settings', '');
  assert.equal(currentChild.read('u1'), 'c2');
  assert.equal(tab.kept.size, 0);
  assert.deepEqual([...device.kept.values()], ['c2']);
});
