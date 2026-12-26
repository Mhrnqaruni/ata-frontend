// The one voice of the page (follow-up 2, K5). Our server gives the words in the warm voice; when that takes 8 seconds or
// fails, the phone's own voice reads them. One thing speaks at a time, and the last 30 sounds are kept until sign-out.
// Area: family

import { beginnings } from './beginnings.js';

const TOO_LATE = 8000; // ms
const SOON = 300; // ms: from here on the button says "One moment…"
const KEPT = 30; // sounds
// Five thousandths of a second of nothing, played inside the press: an iPhone then lets the same player sound later.
const SILENCE =
  'data:audio/wav;base64,UklGRkwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSgAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';

const kept = new Map(); // the words → { url, starts: the second at which each part begins, or null }
let player; // the page's one <audio>
let current = null; // what speaks or is on its way
let unlocked = false; // the phone's own voice has been started inside a press once

/** Stops what speaks or is on its way: another box, the next question, the microphone. */
export function quiet() {
  current?.stop();
}

/** Drops the kept sounds, which hold the parent's words: at sign-out. */
export function forget() {
  quiet();
  kept.forEach(({ url }) => URL.revokeObjectURL(url));
  kept.clear();
}
globalThis.window?.addEventListener?.('mst-session-reset', forget);

/** Has the browser look for its voices now, so that they're there when the phone's own voice is needed. */
export const wakeVoices = () => window.speechSynthesis?.getVoices();

// The device's own English voice, the British one first. Undefined while the browser is still looking for its voices.
function voiceHere() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const english = voices.filter((voice) => voice.localService && /^en([-_]|$)/i.test(voice.lang));
  return english.find((voice) => /^en[-_]GB/i.test(voice.lang)) ?? english[0];
}

// An iPhone speaks only if it was first asked to inside a press.
function unlockVoice() {
  if (unlocked || !window.speechSynthesis) return;
  window.speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(' '), { volume: 0 }));
  unlocked = true;
}

function keep(words, sound) {
  kept.delete(words);
  kept.set(words, sound);
  if (kept.size <= KEPT) return;
  const [oldest, { url }] = kept.entries().next().value;
  kept.delete(oldest);
  URL.revokeObjectURL(url);
}

// Where each part begins in the sound, read from its pauses; null when it can't be told.
async function startsIn(blob, parts) {
  try {
    const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
    const lengths = parts.map((part) => part.length);
    return beginnings(audio.getChannelData(0), audio.sampleRate, lengths);
  } catch {
    return null;
  }
}

const partAt = (starts, second) => starts.reduce((at, start, n) => (second >= start ? n : at), 0);

/**
 * Reads `parts`, each a sentence of its own; call it inside the press. `sound(words, signal)` gets them from the server as
 * one MP3. `tell(state, part)` hears 'waiting', 'coming' (after 0.3 s), 'speaking' with the part being said (-1 when that
 * can't be told) and in the end 'idle' or 'failed'. Returns { live, stop }.
 */
export function speak(parts, { sound, tell }) {
  quiet();
  unlockVoice();
  player ??= new Audio();
  const words = parts.join('\n\n');
  const fetching = new AbortController();
  let phone = false; // the phone's own voice has taken over
  let late;
  const reading = { live: true, stop: () => end('idle') };
  current = reading;
  tell('waiting', -1);
  const soon = setTimeout(() => tell('coming', -1), SOON);

  function say(part) {
    clearTimeout(soon);
    if (reading.live) tell('speaking', part);
  }
  function hush() {
    clearTimeout(soon);
    clearTimeout(late);
    fetching.abort();
    Object.assign(player, { onplaying: null, ontimeupdate: null, onended: null, onerror: null });
    player.pause();
    window.speechSynthesis?.cancel();
  }
  function end(state) {
    if (!reading.live) return;
    reading.live = false;
    if (current === reading) current = null;
    hush();
    tell(state, -1);
  }
  function phoneVoice() {
    if (!reading.live || phone) return;
    phone = true;
    hush();
    const voice = voiceHere();
    if (!voice) return end('failed');
    parts.forEach((text, n) => {
      const utterance = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang, rate: 0.9 });
      utterance.onstart = () => say(n);
      utterance.onerror = () => end('idle');
      if (n === parts.length - 1) utterance.onend = () => end('idle');
      window.speechSynthesis.speak(utterance);
    });
  }
  function play(entry) {
    const part = () => (entry.starts ? partAt(entry.starts, player.currentTime) : -1);
    player.onplaying = player.ontimeupdate = () => say(part());
    player.onended = () => end('idle');
    player.onerror = () => {
      kept.delete(words); // a sound that can't be played isn't kept
      URL.revokeObjectURL(entry.url);
      phoneVoice();
    };
    player.src = entry.url;
    player.play().catch(phoneVoice);
  }

  const held = kept.get(words);
  if (held) {
    keep(words, held); // the newest again
    play(held);
    return reading;
  }
  player.src = SILENCE;
  player.play().catch(() => {});
  late = setTimeout(phoneVoice, TOO_LATE);
  sound(words, fetching.signal).then((blob) => {
    if (!reading.live || phone) return;
    clearTimeout(late);
    const entry = { url: URL.createObjectURL(blob), starts: parts.length === 1 ? [0] : null };
    keep(words, entry);
    if (parts.length > 1) startsIn(blob, parts).then((starts) => (entry.starts = starts));
    play(entry);
  }, phoneVoice);
  return reading;
}
