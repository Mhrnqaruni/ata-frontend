// Which AI did a task and why the fallback stepped in (Phase 1.70, design.md §3.7, §3.8, §5.6): the sentence, the line under a
// task's job, the calls' line and the words of all the server's reasons, from tasks whose calls failed in each way.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { callsLine, FAILURES, whoDidIt, whoLine } from '../src/areas/owner/aiModels/fallbackWords.js';
import { call, failed, G38, helped, SONNET } from './aiUseReply.mjs';

const OPUS = 'claude-opus-5-6';
const G37 = 'gemini-3.7-flash';
const main = (model = SONNET) => call(model, 'main');
const mains = (n) => Array.from({ length: n }, () => main());
const pair = (reason) => [failed(reason), helped(reason)];
const sentence = (timeline, outcome = 'recovered') => {
  const [plain = '', bold] = whoDidIt({ outcome, timeline });
  return bold ? `${plain}**${bold}**.` : plain;
};

test('no fallback: who did the work, one AI or several, and an older record too', () => {
  assert.equal(sentence([main(), main()], 'done'), 'Claude Sonnet 5.6 did the work.');
  assert.equal(sentence([main(), main(OPUS)], 'done'), 'Claude Sonnet 5.6 and Claude Opus 5.6 did the work.');
  assert.equal(sentence([call(G38, 'only')], 'done'), 'Gemini 3.8 Flash did the work.');
  assert.equal(sentence([call(G37, null, { failure: undefined })], 'done'), 'Gemini 3.7 Flash did the work.');
  assert.equal(sentence([failed('busy'), main()]), 'Claude Sonnet 5.6 did the work.', 'its second try worked');
});

test('the fallback did a part: why and how often, with its part in bold', () => {
  assert.equal(
    sentence([...mains(3), ...pair('busy'), ...pair('busy')]),
    'Claude Sonnet 5.6 did the work. It was too busy 2 times, so **Gemini 3.8 Flash did those parts as the fallback**.'
  );
  assert.equal(
    sentence([...mains(2), ...pair('unusable')]),
    'Claude Sonnet 5.6 did the work. It gave no usable answer 1 time, so **Gemini 3.8 Flash did that part as the fallback**.'
  );
});

test('when the fallback did half of it or more, the main AI only did "part of the work"', () => {
  assert.equal(
    sentence([...mains(2), ...pair('busy'), ...pair('busy')]),
    'Claude Sonnet 5.6 did part of the work. It was too busy 2 times, so **Gemini 3.8 Flash did those parts as the fallback**.'
  );
  const off = Array.from({ length: 14 }, () => helped('switched_off'));
  assert.equal(
    sentence([...mains(4), ...off]),
    'Claude Sonnet 5.6 did part of the work. It was switched off, so **Gemini 3.8 Flash did 14 parts as the fallback**.'
  );
  // An answer that couldn't be used is no work: three tries, one answer.
  assert.match(sentence([main(), failed('busy'), ...pair('busy')]), /^Claude Sonnet 5\.6 did part of the work\./);
});

test("a rest never hides its reason, and the fallback's parts are counted, not the times", () => {
  const rests = Array.from({ length: 24 }, () => helped('resting'));
  const end = ', so **Gemini 3.8 Flash did 25 parts as the fallback**.';
  assert.equal(
    sentence([...mains(12), ...pair('credit'), ...rests]),
    `Claude Sonnet 5.6 did part of the work. It had no credit left in its account${end}`
  );
  assert.equal(
    sentence([...mains(26), ...pair('busy'), ...rests]),
    `Claude Sonnet 5.6 did the work. It was too busy${end}`
  );
  assert.equal(
    sentence([...pair('credit'), ...rests]),
    'Claude Sonnet 5.6 had no credit left in its account, so **Gemini 3.8 Flash did the work as the fallback**.'
  );
  // With no other reason, all that is known is that the AI wasn't answering.
  assert.equal(
    sentence([...mains(2), helped('resting')]),
    "Claude Sonnet 5.6 did the work. It wasn't answering, so **Gemini 3.8 Flash did 1 part as the fallback**."
  );
  const last = helped('resting', { outcome: 'error', failure: 'busy' });
  assert.equal(
    sentence([...pair('credit'), last], 'failed'),
    'Neither AI could do it: Claude Sonnet 5.6 had no credit left in its account, and Gemini 3.8 Flash was too busy.'
  );
});

test('several reasons: the most frequent one "or failed"', () => {
  assert.equal(
    sentence([...mains(4), ...pair('too_slow'), ...pair('busy'), ...pair('busy')]),
    'Claude Sonnet 5.6 did the work. It was too busy or failed 3 times, so **Gemini 3.8 Flash did those parts as the fallback**.'
  );
});

test('the fallback did all of it', () => {
  assert.equal(
    sentence([...pair('busy'), ...pair('busy')]),
    'Claude Sonnet 5.6 was too busy, so **Gemini 3.8 Flash did the work as the fallback**.'
  );
  // Nobody asked Claude, so no model of it has a call in the list.
  assert.equal(
    sentence([helped('switched_off'), helped('switched_off')]),
    'Claude was switched off, so **Gemini 3.8 Flash did the work as the fallback**.'
  );
  // The parents' jobs start with Gemini, and Claude is their fallback.
  assert.equal(
    sentence([failed('busy', G38), call(SONNET, 'fallback', { fallback_reason: 'busy' })]),
    'Gemini 3.8 Flash was too busy, so **Claude Sonnet 5.6 did the work as the fallback**.'
  );
  assert.match(sentence([call(SONNET, 'fallback', { fallback_reason: 'resting' })]), /^Gemini wasn't answering, so/);
  // Files too big or too many for Claude go to Gemini without asking Claude.
  assert.equal(
    sentence([helped('too_big'), helped('too_big')]),
    "Claude can't take so much at once, so **Gemini 3.8 Flash did the work as the fallback**."
  );
});

test('a reason that lasts is never counted: nobody was switched off three times', () => {
  const part = (reason) => sentence([...mains(4), helped(reason), helped(reason), helped(reason)]);
  const end = ', so **Gemini 3.8 Flash did 3 parts as the fallback**.';
  assert.equal(part('switched_off'), `Claude Sonnet 5.6 did the work. It was switched off${end}`);
  assert.equal(part('credit'), `Claude Sonnet 5.6 did the work. It had no credit left in its account${end}`);
  assert.match(
    sentence([...mains(2), helped('gone')]),
    /It has ended, so \*\*Gemini 3\.8 Flash did 1 part as the fallback/
  );
});

test('a task with two models goes by the company, not by "it"', () => {
  assert.equal(
    sentence([main(), main(OPUS), ...pair('busy')]),
    'Claude Sonnet 5.6 and Claude Opus 5.6 did the work. Claude was too busy 1 time, so **Gemini 3.8 Flash did that part as the fallback**.'
  );
});

test('neither AI could do it, and a task that says nothing here', () => {
  const last = helped('busy', { outcome: 'error', failure: 'too_slow' });
  assert.equal(
    sentence([main(), failed('busy'), last], 'failed'),
    'Neither AI could do it: Claude Sonnet 5.6 was too busy, and Gemini 3.8 Flash took too long.'
  );
  assert.equal(sentence([failed('busy')], 'failed'), '', 'it had no fallback: the problem above says why');
  assert.equal(sentence([main()], 'running'), '');
  assert.equal(sentence([], 'done'), '');
});

test('the line under a job: who did it, and how often the fallback helped', () => {
  const line = (used, all = false) => whoLine({ model: SONNET, fallback_used: used, by_fallback: all });
  assert.deepEqual(line(0), ['Claude Sonnet 5.6']);
  assert.deepEqual(line(1), ['Claude Sonnet 5.6,', 'fallback used 1 time']);
  assert.deepEqual(line(1200), ['Claude Sonnet 5.6,', 'fallback used 1,200 times']);
  const all = { model: G38, fallback_used: 8, by_fallback: true };
  assert.deepEqual(whoLine(all), ['Gemini 3.8 Flash'], 'the tag says the rest');
  assert.deepEqual(whoLine({ model: null, fallback_used: 0, by_fallback: false }), []);
});

test("the calls' line: done by the fallback, re-sent, or not usable", () => {
  const line = (timeline, outcome = 'recovered') => callsLine({ outcome, timeline });
  assert.equal(line([main(), ...pair('busy'), ...pair('busy')]), '2 busy, done by the fallback');
  assert.equal(line([main(), ...pair('busy'), ...pair('declined')]), '2 done by the fallback');
  assert.equal(line([helped('switched_off')]), '1 done by the fallback');
  assert.equal(line([failed('busy'), main()]), '1 busy, re-sent');
  assert.equal(line([call(G37, null, { outcome: 'error', http_status: 429 }), call(G37, null)]), '1 busy, re-sent');
  assert.equal(line([failed('cut_off'), main()], 'partly_failed'), '1 without a usable answer');
  assert.equal(line([main()], 'done'), 'All answered');
});

// The chips' own rules, with MUI's parts as plain names.
async function chips() {
  const { outputFiles } = await build({
    stdin: { contents: "export * from './src/areas/owner/components/Chips';", resolveDir: process.cwd() },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    write: false,
    external: ['react', 'react/jsx-runtime'],
    plugins: [
      {
        name: 'mui',
        setup(b) {
          b.onResolve({ filter: /^@mui\// }, ({ path }) => ({ path, namespace: 'mui' }));
          const names = "export default 'svg'; export const Chip = 'Chip', Tooltip = 'Tooltip';";
          b.onLoad({ filter: /.*/, namespace: 'mui' }, () => ({ contents: names }));
        },
      },
    ],
  });
  const module = { exports: {} };
  new Function('require', 'module', outputFiles[0].text)(createRequire(import.meta.url), module);
  return module.exports;
}

test("each call that failed has a chip with words, and one that MST didn't send says so", async () => {
  const { callOutcome } = await chips();
  const unsent = { outcome: 'error', cost_status: 'free' };
  const label = (failure) => callOutcome({ ...unsent, failure }).label;
  assert.equal(label('too_big'), 'Not sent');
  assert.equal(label('signed_out'), 'Not signed in');
  assert.equal(callOutcome({ outcome: 'error', cost_status: 'unknown', failure: 'too_slow' }).label, 'Timed out');
  for (const failure of Object.keys(FAILURES)) assert.ok(label(failure), failure);
});

test("every reason of the server's has its words, and a chip of its own when it was asked", () => {
  const words = {
    busy: ['was too busy', 'AI busy'],
    full: ['had no free place', 'No free place'],
    unreachable: ["wasn't answering", 'No answer'],
    too_slow: ['took too long', 'Timed out'],
    credit: ['had no credit left in its account', 'No credit'],
    limit: ["refused MST's calls", 'Refused'],
    key: ["refused MST's key", 'Refused'],
    signed_out: ["wasn't signed in", 'Not signed in'],
    declined: ["wouldn't answer", 'Declined'],
    cut_off: ['stopped before the end', 'Cut short'],
    unusable: ['gave no usable answer', 'Not usable'],
    cannot_take: ["couldn't take the request", 'Refused'],
    too_big: ["can't take so much at once", undefined],
    gone: ['has ended', 'Model ended'],
    resting: ["wasn't answering", undefined],
    switched_off: ['was switched off', undefined],
  };
  assert.deepEqual(
    Object.fromEntries(Object.entries(FAILURES).map(([key, each]) => [key, [each.did, each.chip]])),
    words
  );
  // A reason this page doesn't know yet still makes a true sentence.
  assert.equal(
    sentence(pair('something_new')),
    'Claude Sonnet 5.6 failed, so **Gemini 3.8 Flash did the work as the fallback**.'
  );
});
