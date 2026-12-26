// Her questions in a talk, in her order (Phase 1.71's follow-up 2, K14): one goes out at a time, the same one twice in a row is
// asked once, and one that failed can be asked again while the others go on.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filesFor,
  inField,
  isAgain,
  isLate,
  joined,
  messagesOf,
  nextOf,
  settled,
  turnsOf,
  wayOut,
} from '../src/areas/family/ask/line.js';
import { ANOTHER_WAY, EXPLAIN_THIS } from '../src/areas/family/ask/talkRules.js';

const card = (place) => ({ place, number: String(place + 1) });
const waits = (id, more) => ({ id, text: EXPLAIN_THIS, materialIds: [], asked: card(0), at: 0, ...more });
const turn = (id, status, more = {}) => ({
  id,
  text: EXPLAIN_THIS,
  asked: card(0),
  ...more,
  activity: { status, result: { reply: 'So.' }, materialIds: more.materialIds ?? [] },
});
const seen = (turns, line, own) => messagesOf(turns, line, own).map(({ id, state }) => `${id} ${state}`);

test('one goes out at a time, and the others wait in her order', () => {
  const line = [waits('a'), waits('b'), waits('c')];
  assert.equal(nextOf(line, []).id, 'a');
  assert.deepEqual(seen([], line), ['a waiting', 'b next', 'c next']);
  assert.equal(nextOf(line, [turn('a', 'running')]), undefined);
  assert.deepEqual(seen([turn('a', 'running')], line), ['a waiting', 'b next', 'c next']);
  assert.equal(nextOf(line, [turn('a', 'completed')]).id, 'b');
  assert.deepEqual(seen([turn('a', 'completed')], line), ['a answer', 'b waiting', 'c next']);
});

test('one that failed keeps its place, and the others go on', () => {
  const [b, c] = [{ asked: card(1) }, { asked: card(2) }];
  const line = [waits('a', { problem: 'No internet.' }), waits('b', b), waits('c', c)];
  assert.equal(nextOf(line, []).id, 'b');
  const turns = [turn('b', 'completed', b)];
  assert.deepEqual(seen(turns, settled(line, turns)), ['a failed', 'b answer', 'c waiting']);
  assert.deepEqual(settled([waits('b'), waits('c')], turns).map(({ id }) => id), ['c']); // prettier-ignore
  assert.deepEqual(settled([waits('b')], turns), []);
});

test('“Try again” is the same question at the end; what the server had failed goes from its old place', () => {
  const failed = waits('a', { problem: 'No internet.' });
  const other = waits('b', { asked: card(1) });
  const again = joined([failed, other], waits('new'));
  assert.deepEqual(again.map(({ id, problem }) => [id, problem]), [['b', undefined], ['a', undefined]]); // prettier-ignore
  const turns = [turn('x', 'failed', { materialIds: ['m'] }), turn('y', 'completed', { asked: card(1) })];
  assert.deepEqual(seen(turns, []), ['x failed', 'y answer']);
  assert.deepEqual(seen(turns, [waits('z', { materialIds: ['m'] })]), ['y answer', 'z waiting']);
  assert.deepEqual(seen(turns, [waits('z', { asked: card(2) })]), ['x failed', 'y answer', 'z waiting']);
});

test('the same question twice in a row is asked once', () => {
  const last = (turns, line) => messagesOf(turns, line).at(-1);
  const question = waits('new');
  assert.equal(isAgain(undefined, question), false);
  assert.equal(isAgain(last([], [waits('a')]), question), true);
  assert.equal(isAgain(last([], [waits('a')]), waits('new', { asked: card(1) })), false);
  assert.equal(isAgain(last([], [waits('a')]), waits('new', { materialIds: ['m'] })), false);
  assert.equal(isAgain(last([turn('a', 'completed')], []), question), true); // its answer stands there
  assert.equal(isAgain(last([turn('a', 'failed')], []), question), false);
  const another = { text: ANOTHER_WAY };
  assert.equal(isAgain(last([turn('a', 'completed', another)], []), waits('new', another)), false); // once more
  assert.equal(isAgain(last([turn('a', 'running', another)], []), waits('new', another)), true);
});

test('a photo stands with the message that brought it, and never the homework’s own', () => {
  const turns = [
    turn('a', 'completed', { materialIds: ['own', 'm1'] }),
    turn('b', 'completed', { materialIds: ['m1'] }),
    turn('c', 'completed', { materialIds: ['m1', 'm2', 'None'] }),
  ];
  assert.deepEqual(messagesOf(turns, [], ['own']).map(({ photos }) => photos), [['m1'], [], ['m2']]); // prettier-ignore
});

test('from Home a question without a photo takes the newest one along', () => {
  const turns = [turn('a', 'completed', { materialIds: ['m1'] }), turn('b', 'completed')];
  assert.deepEqual(filesFor(waits('c'), turns), ['m1']);
  assert.deepEqual(filesFor(waits('c', { materialIds: ['m2'] }), turns), ['m2']);
  assert.deepEqual(filesFor(waits('c'), []), []);
});

test('what nobody has asked after an hour goes back into the field, in words that stand alone', () => {
  const HOUR = 3600000;
  assert.equal(isLate(waits('a'), [], HOUR), false);
  assert.equal(isLate(waits('a'), [], HOUR + 1), true);
  assert.equal(isLate(waits('a'), [turn('a', 'running')], HOUR + 1), false);
  const words = (text, asked = card(2)) => inField({ text, asked });
  assert.equal(words(EXPLAIN_THIS), 'Please explain question 3 to me.');
  assert.equal(words(ANOTHER_WAY), 'Explain question 3 to me another way.');
  assert.equal(words('More like question 1.'), 'More like question 1.');
  assert.equal(words('Is it hard?', null), 'Is it hard?');
});

test('a question goes with its tries that failed, and only while nothing is being answered', () => {
  const ways = (turns, line) => {
    const messages = messagesOf(turns, line);
    return messages.map((message) => [message.id, wayOut(message, messages), message.tries.join()]);
  };
  const [b, c] = [{ asked: card(1) }, { asked: card(2) }];
  assert.deepEqual(ways([turn('a', 'completed'), turn('b', 'failed', b)], []), [['a', 'asks', 'a'], ['b', 'asks', 'b']]); // prettier-ignore
  assert.deepEqual(ways([turn('a', 'completed'), turn('b', 'running', b)], [waits('c', c)]), [
    ['a', '', 'a'],
    ['b', '', 'b'],
    ['c', 'at once', ''], // the server doesn't have it yet
  ]);
  assert.deepEqual(ways([], [waits('a', { problem: 'No internet.' }), waits('b', b)]), [['a', 'at once', ''], ['b', '', '']]); // prettier-ignore
  // Asked again: the try that failed before isn't shown, so it has to go along.
  assert.deepEqual(ways([turn('x', 'failed'), turn('b', 'completed', b), turn('y', 'completed')], []), [
    ['b', 'asks', 'b'],
    ['y', 'asks', 'x,y'],
  ]);
  assert.deepEqual(ways([turn('x', 'failed')], [waits('y', { problem: 'No internet.' })]), [['y', 'asks', 'x']]);
});

test('one taken out lets the newest page begin earlier, and nothing stands there twice', () => {
  const ids = (older, newest) => turnsOf(older.map((id) => ({ id })), newest.map((id) => ({ id }))).map(({ id }) => id); // prettier-ignore
  assert.deepEqual(ids(['a', 'b'], ['c', 'd']), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ids(['a', 'b'], ['b', 'd']), ['a', 'b', 'd']);
});
