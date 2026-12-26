// The voice of "Listen" (follow-up 2, K5): the order of a press, our server's sound, the phone's own voice when that
// takes too long or fails, the sounds kept until sign-out, and where the question and each answer begin.
// Area: family

import test from 'node:test';
import assert from 'node:assert/strict';
import { beginnings, pausesIn } from '../src/areas/family/ui/beginnings.js';

// A browser as far as the voice needs one: the page's <audio>, the phone's own voice and the sign-out event.
const steps = []; // what happened, in its order
let audio; // the one <audio> of the page
let refuse = false; // the player can't play what it got
const HAZEL = { name: 'Hazel', lang: 'en-GB', localService: true };
let voices = [HAZEL];
const spoken = [];
const events = {};
globalThis.Audio = class {
  constructor() {
    audio = this;
    steps.push('new player');
  }
  play() {
    const silent = this.src.startsWith('data:');
    steps.push(silent ? 'play silence' : 'play sound');
    if (silent || !refuse) return Promise.resolve();
    queueMicrotask(() => this.onerror?.()); // as a browser does: the error first, then the promise
    return Promise.reject(new Error('NotSupported'));
  }
  pause() {}
};
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
  }
};
globalThis.window = {
  speechSynthesis: {
    getVoices: () => voices,
    speak: (utterance) => spoken.push(utterance),
    cancel: () => {},
  },
  addEventListener: (name, listener) => (events[name] = listener),
};
const { forget, quiet, speak } = await import('../src/areas/family/ui/player.js');

// Our server: every request waits until the test answers it.
const asked = [];
const sound = (words, signal) => {
  steps.push('ask the server');
  return new Promise((resolve, reject) => asked.push({ words, signal, resolve, reject }));
};
const MP3 = () => new Blob(['mp3'], { type: 'audio/mpeg' });
const settle = () => new Promise(setImmediate);

function press(parts) {
  const told = [];
  const reading = speak(parts, { sound, tell: (state, part) => told.push(part < 0 ? state : `${state} ${part}`) });
  return { told, reading };
}

function fresh(t) {
  forget(); // before the timers are the test's own: it clears the last test's
  t.mock.timers.enable({ apis: ['setTimeout'] });
  steps.length = spoken.length = asked.length = 0;
  refuse = false;
}

test('a press: the player starts inside it, then the server is asked, and its sound plays in the same player', async (t) => {
  fresh(t);
  const { told } = press(['Show me 8 counters.']);
  assert.deepEqual(steps, ['new player', 'play silence', 'ask the server']);
  assert.deepEqual([spoken[0].text, spoken[0].volume], [' ', 0]); // an iPhone lets its own voice speak later
  assert.deepEqual(told, ['waiting']);
  t.mock.timers.tick(300);
  assert.deepEqual(told, ['waiting', 'coming']);
  asked[0].resolve(MP3());
  await settle();
  assert.deepEqual(steps.slice(3), ['play sound']);
  audio.onplaying();
  audio.onended();
  assert.deepEqual(told, ['waiting', 'coming', 'speaking 0', 'idle']);
});

test('a question and its answers go as one sound, its pauses between them', async (t) => {
  fresh(t);
  press(['What is 3 + 4?', '7', '8']);
  assert.equal(asked[0].words, 'What is 3 + 4?\n\n7\n\n8');
});

test('too late: after 8 seconds the phone reads the same words, and the server’s sound is left', async (t) => {
  fresh(t);
  const { told } = press(['Which is bigger?', 'a half']);
  t.mock.timers.tick(7999);
  assert.equal(spoken.length, 0);
  t.mock.timers.tick(1);
  assert.deepEqual(
    spoken.map((words) => words.text),
    ['Which is bigger?', 'a half']
  );
  assert.ok(asked[0].signal.aborted);
  asked[0].resolve(MP3());
  await settle();
  assert.ok(!steps.includes('play sound'));
  spoken[0].onstart();
  spoken[1].onstart();
  spoken[1].onend();
  assert.deepEqual(told, ['waiting', 'coming', 'speaking 0', 'speaking 1', 'idle']);
});

test('refused, or the line cut: the phone reads at once; a phone without a voice says it can’t', async (t) => {
  fresh(t);
  // only a voice of the device itself, as an online one would send the words to the browser's maker; British first
  voices = [
    { name: 'Google UK English', lang: 'en-GB', localService: false },
    { name: 'David', lang: 'en-US', localService: true },
    { name: 'Hazel', lang: 'en_GB', localService: true },
  ];
  const first = press(['Count them.']);
  asked[0].reject(new Error('429'));
  await settle();
  assert.deepEqual([spoken[0].text, spoken[0].voice.name, spoken[0].rate], ['Count them.', 'Hazel', 0.9]);
  first.reading.stop();
  voices = [];
  const second = press(['Draw them.']);
  asked[1].reject(new Error('Network Error'));
  await settle();
  assert.deepEqual(second.told, ['waiting', 'failed']);
  voices = [HAZEL];
});

test('a sound that can’t be played is not kept, and the phone reads', async (t) => {
  fresh(t);
  refuse = true;
  press(['Read this.']);
  asked[0].resolve(MP3());
  await settle();
  assert.equal(spoken.at(-1).text, 'Read this.');
  refuse = false;
  press(['Read this.']);
  assert.equal(asked.length, 2); // asked again
});

test('a second press of the same words asks nobody and begins at once', async (t) => {
  fresh(t);
  press(['Show me 8.']);
  asked[0].resolve(MP3());
  await settle();
  audio.onended();
  steps.length = 0;
  const { told } = press(['Show me 8.']);
  assert.deepEqual(steps, ['play sound']);
  assert.equal(asked.length, 1);
  audio.onplaying();
  assert.deepEqual(told, ['waiting', 'speaking 0']);
});

test('pressed elsewhere while it’s coming: the first stops, and its sound never plays', async (t) => {
  fresh(t);
  const first = press(['One.']);
  const second = press(['Two.']);
  assert.deepEqual(first.told, ['waiting', 'idle']);
  assert.ok(asked[0].signal.aborted);
  asked[0].resolve(MP3());
  await settle();
  assert.ok(!steps.includes('play sound'));
  asked[1].resolve(MP3());
  await settle();
  assert.equal(steps.filter((step) => step === 'play sound').length, 1);
  assert.deepEqual(second.told, ['waiting']);
});

test('the page left, or the microphone, while it’s coming: nothing speaks later', async (t) => {
  fresh(t);
  const { told, reading } = press(['One.']);
  reading.stop(); // the button's page goes away
  press(['Two.']);
  quiet(); // the microphone
  asked.forEach(({ resolve }) => resolve(MP3()));
  await settle();
  t.mock.timers.tick(8000);
  assert.ok(!steps.includes('play sound'));
  assert.equal(spoken.length, 0);
  assert.deepEqual(told, ['waiting', 'idle']);
});

test('the last 30 sounds are kept, and none after sign-out', async (t) => {
  fresh(t);
  const revoked = t.mock.method(URL, 'revokeObjectURL');
  const listen = async (words) => {
    press([words]);
    asked.at(-1)?.resolve(MP3());
    await settle();
    quiet();
  };
  for (let n = 0; n < 31; n++) await listen(`Sentence ${n}.`);
  assert.equal(revoked.mock.callCount(), 1); // the oldest went
  const before = asked.length;
  await listen('Sentence 30.');
  assert.equal(asked.length, before);
  events['mst-session-reset']();
  assert.equal(revoked.mock.callCount(), 31);
  await listen('Sentence 30.');
  assert.equal(asked.length, before + 1);
});

// A sound of loud and quiet stretches, [seconds, loud], 1,000 samples a second.
const soundOf = (...stretches) =>
  Float32Array.from(stretches.flatMap(([seconds, loud]) => Array(Math.round(seconds * 1000)).fill(loud ? 0.5 : 0)));

test('a part begins after the pause that fits its length, not after one inside another part', () => {
  const samples = soundOf([0.5, false], [0.5, true], [0.3, false], [0.5, true], [0.4, false], [0.5, true]);
  assert.deepEqual(
    pausesIn(samples, 1000).map(({ from, to }) => [from.toFixed(2), to.toFixed(2)]),
    [
      ['1.00', '1.30'],
      ['1.80', '2.20'],
    ] // not the silence before the first word
  );
  const starts = beginnings(samples, 1000, [30, 15]);
  assert.deepEqual(
    starts.map((second) => second.toFixed(1)),
    ['0.0', '2.2']
  );
  assert.equal(beginnings(samples, 1000, [10, 10, 10, 10]), null); // fewer pauses than parts: nothing is ringed
});
