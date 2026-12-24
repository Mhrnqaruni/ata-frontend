// "Listen" speaks only with a voice of the device itself: an online voice would send the words to the browser's maker
// (Phase 1.71, What We Want D28). The button comes when the browser has found its voices.

import test from 'node:test';
import assert from 'node:assert/strict';
import { isEnglish, listen, offer } from '../src/areas/family/ui/listen.js';

const voice = (name, lang, localService) => ({ name, lang, localService });
const DAVID = voice('David', 'en-US', true);
const HAZEL = voice('Hazel', 'en_GB', true);
const ONLINE = voice('Google UK English Female', 'en-GB', false);

function browser(found) {
  const looks = new Set();
  const spoken = [];
  globalThis.window = {
    speechSynthesis: {
      voices: found,
      getVoices() {
        return this.voices;
      },
      addEventListener: (name, look) => looks.add(look),
      removeEventListener: (name, look) => looks.delete(look),
      cancel: () => {},
      speak: (words) => spoken.push(words),
    },
  };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  return {
    looks,
    spoken,
    arrive(voices) {
      window.speechSynthesis.voices = voices;
      looks.forEach((look) => look());
    },
  };
}

const box = (text) => ({ cloneNode: () => ({ textContent: text, querySelectorAll: () => [] }) });
const button = (text) => ({ getAttribute: () => 'false', closest: () => box(text) });
const WORDS = 'Show me 8 counters. Now take 3 away. How many are there?';

test('no button without a voice of the device, and it comes when the voices are there', () => {
  const page = browser([]);
  const told = [];
  const end = offer(box(WORDS), (offered) => told.push(offered));
  page.arrive([ONLINE]);
  page.arrive([ONLINE, DAVID]);
  assert.deepEqual(told, [false, false, true]);
  end();
  assert.equal(page.looks.size, 0);
});

test('the voice is one of the device, the British one first', () => {
  const page = browser([ONLINE, DAVID, HAZEL]);
  listen(button(WORDS), () => {});
  assert.equal(page.spoken[0].voice, HAZEL);
  assert.equal(page.spoken[0].lang, 'en_GB');
  const other = browser([ONLINE, DAVID]);
  listen(button(WORDS), () => {});
  assert.equal(other.spoken[0].voice, DAVID);
});

test('no button for words in another language, nor in a browser that cannot speak', () => {
  browser([HAZEL]);
  const told = [];
  offer(box('Pokaż mi osiem guzików i zabierz trzy.'), (offered) => told.push(offered));
  globalThis.window = {};
  offer(box(WORDS), (offered) => told.push(offered))();
  assert.deepEqual(told, [false, false]);
});

test('a sum is English by its words, not by its numbers', () => {
  assert.ok(isEnglish('What is 1/4 + 2/4?'));
  assert.ok(isEnglish('Multiply 3p by 2 to get 6p, and multiply 5 by 2 to get 10.'));
  assert.ok(!isEnglish('Ile to jest 1/4 + 2/4?'));
  assert.ok(!isEnglish('3 + 4 = 7'));
});
