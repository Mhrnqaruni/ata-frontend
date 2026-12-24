// Nothing of a child's test gets lost (Phase 1.71's follow-up, C7): what a phone keeps, what it sends, and which of two
// phones' answers stands. The stand-in server keeps the real rules of family/exam/answers.py and tries.py.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { answersOf, freshTry, toSend, tryNow, withAnswer } from '../src/areas/family/test/tryRules.js';
import { trySender } from '../src/areas/family/test/trySender.js';
import { isGiven } from '../src/areas/family/test/testRules.js';

const at = (second) => new Date(second * 1000).toISOString();
const later = (one, other) => Date.parse(one) > Date.parse(other);

function server() {
  const here = { now: at(9000), answers: {}, way: null, marking: null, asked: [], fail: [] };
  const state = () => structuredClone({ answers: here.answers, way: here.way, marking: here.marking });
  // 'lost' never arrives; 'deaf' arrives, and its answer doesn't come back.
  const asked = async (name, body, act) => {
    const fail = here.fail.shift();
    if (fail === 'lost') throw new Error('Network Error');
    if (fail) throw Object.assign(new Error(fail), { response: { status: Number(fail) || undefined } });
    here.asked.push([name, body]);
    act();
    return state();
  };
  here.state = state;
  here.api = {
    answer: (body) =>
      asked('answer', body, () => {
        if ((here.marking?.id ?? null) !== body.after) return;
        for (const [name, { pick, text, at: given, over }] of Object.entries(body.answers)) {
          const when = later(given, here.now) ? here.now : given;
          const old = here.answers[name];
          if (old && later(old.at, when) && over !== old.at) continue;
          here.answers[name] = JSON.parse(JSON.stringify({ pick, text, at: when }));
        }
        here.way = body.way;
        if (here.way !== 'paper' && !Object.values(here.answers).some(isGiven))
          Object.assign(here, { answers: {}, way: null });
      }),
    handIn: (what) =>
      asked('handIn', what, () => {
        if (here.marking?.id === what.id) return;
        Object.assign(here, { marking: { id: what.id, status: 'queued' }, answers: {}, way: null });
      }),
  };
  return here;
}

/** A phone at the test: `write` types, `send` sends what waits, `shown` is what stands there. */
function phone(at_, kept = null) {
  const here = { kept, state: at_.state() };
  here.now = () => tryNow(here.kept, here.state);
  here.shown = () =>
    Object.fromEntries(Object.entries(answersOf(here.now(), here.state)).map(([q, a]) => [q, a.pick ?? a.text]));
  here.write = (name, value, second) => {
    const what = typeof value === 'number' ? { pick: value } : { text: value };
    here.kept = withAnswer(here.now(), here.state, name, what, at(second));
  };
  here.send = trySender({
    read: here.now,
    write: (next) => (here.kept = next),
    api: at_.api,
    take: (state) => (here.state = state),
  });
  return here;
}

test('without internet everything stays on the phone, and goes later: only what changed, with its time', async () => {
  const school = server();
  const kai = phone(school);
  kai.write('q1', 2, 10);
  assert.equal(await kai.send(), null);
  school.fail = ['lost'];
  kai.write('q2', '7/5', 20);
  assert.match((await kai.send()).message, /Network/);
  const again = phone(school, JSON.parse(JSON.stringify(kai.kept))); // the app was closed and opened again
  assert.deepEqual(again.shown(), { q1: 2, q2: '7/5' });
  assert.equal(await again.send(), null);
  assert.deepEqual(school.answers, { q1: { pick: 2, at: at(10) }, q2: { text: '7/5', at: at(20) } });
  assert.deepEqual(Object.keys(school.asked.at(-1)[1].answers), ['q2']);
  assert.equal(toSend(again.kept), null);
});

test('what’s typed while the last letters are on their way still waits, and then goes', async () => {
  const school = server();
  const kai = phone(school);
  kai.write('q1', 'le', 10);
  const sending = kai.send();
  kai.write('q1', 'leaf', 11);
  await sending;
  assert.equal(school.answers.q1.text, 'leaf');
  assert.equal(school.asked.length, 2);
  assert.equal(toSend(kai.kept), null);
});

test('of two phones the newer answer stands, question by question', async () => {
  const school = server();
  const [kai, mum] = [phone(school), phone(school)];
  kai.write('q1', 'roots', 10);
  kai.write('q2', 'air', 30);
  mum.write('q1', 'the roots', 20);
  mum.write('q2', 'light', 25);
  await mum.send();
  assert.deepEqual(kai.shown(), { q1: 'roots', q2: 'air' });
  await kai.send();
  assert.deepEqual(kai.shown(), { q1: 'the roots', q2: 'air' });
  assert.equal(school.answers.q2.text, 'air');
});

test('a phone whose clock is an hour behind still writes over what it has seen', async () => {
  const school = server();
  const [mum, kai] = [phone(school), phone(school)];
  mum.write('q1', 'roots', 5000);
  await mum.send();
  kai.state = school.state();
  kai.write('q1', 'the roots', 1400);
  assert.deepEqual(kai.shown(), { q1: 'the roots' });
  await kai.send();
  assert.equal(school.answers.q1.text, 'the roots');
  assert.deepEqual(kai.shown(), { q1: 'the roots' });
});

test('an answer that the server took isn’t hidden by an older reading of the test', async () => {
  const school = server();
  const kai = phone(school);
  const old = school.state();
  kai.write('q1', 1, 10);
  await kai.send();
  kai.state = old;
  assert.deepEqual(kai.shown(), { q1: 1 });
  kai.write('q1', 3, 5); // and the next one still says which it takes the place of
  assert.equal(toSend(kai.kept).answers.q1.over, at(10));
});

test('when the last answer is taken away, nothing is left of the try', async () => {
  const school = server();
  const kai = phone(school);
  kai.write('q3', 'leaf', 10);
  await kai.send();
  kai.write('q3', '', 11);
  await kai.send();
  assert.deepEqual(school.answers, {});
  assert.deepEqual(kai.shown(), {});
});

test('"I’m done": what waits goes first, then it’s handed in, once, also after a minute without internet', async () => {
  const school = server();
  const kai = phone(school);
  kai.write('q1', 2, 10);
  kai.kept = { ...kai.kept, handIn: { id: 'm1' } };
  school.fail = ['lost'];
  assert.match((await kai.send()).message, /Network/);
  assert.deepEqual(kai.kept.handIn, { id: 'm1' });
  await Promise.all([kai.send(), kai.send()]);
  assert.deepEqual(
    school.asked.map(([name]) => name),
    ['answer', 'handIn']
  );
  assert.equal(school.marking.id, 'm1');
  assert.deepEqual(kai.kept, freshTry('m1')); // the phone's copy goes
});

test('a clear "no" to the hand-in keeps it for the next press', async () => {
  const school = server();
  const kai = phone(school);
  kai.write('q1', 2, 10);
  await kai.send();
  kai.kept = { ...kai.kept, handIn: { id: 'm1' } };
  school.fail = ['409'];
  assert.equal((await kai.send()).response.status, 409);
  assert.deepEqual(kai.kept.handIn, { id: 'm1' });
});

test('handed in on the other phone: what this one still had is over', async () => {
  const school = server();
  const [kai, mum] = [phone(school), phone(school)];
  mum.write('q1', 0, 10);
  mum.kept = { ...mum.kept, handIn: { id: 'm1' } };
  await mum.send();
  kai.write('q2', 'late', 20);
  await kai.send();
  assert.deepEqual(school.answers, {});
  assert.deepEqual(kai.kept, freshTry('m1'));
  assert.deepEqual(kai.shown(), {});
});

test('"Do it on paper" tells the server, also without an answer', async () => {
  const school = server();
  const kai = phone(school);
  kai.kept = { ...kai.now(), way: 'paper' };
  await kai.send();
  assert.equal(school.way, 'paper');
  assert.equal(toSend(kai.kept), null);
});
