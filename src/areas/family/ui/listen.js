// "Listen": reads words out with a voice of the device itself, never one that sends them to the browser's maker (Phase
// 1.71, design B20). No server, no AI. Say.jsx, ask/Answer.jsx and the quiz have the button.
// Area: family

/** The words of a box as one says them: "1 and 3 over 8", "plus", "blank" for a gap, without quotation marks. */
export function sayable(text) {
  return text
    .replace(/[“”„"]/g, ' ')
    .replace(/_{2,}|□/g, ' blank ')
    .replace(/\s*×\s*/g, ' times ')
    .replace(/(\d)\s*[x*]\s*(?=\d)/g, '$1 times ')
    .replace(/\s*÷\s*/g, ' divided by ')
    .replace(/(\d)\s*\/\s*(?=\d)/g, '$1 over ')
    .replace(/(\d)\s+(?=\d+ over \d)/g, '$1 and ')
    .replace(/\s*−\s*(?=\d|blank)/g, ' minus ')
    .replace(/(\d)\s+[–-]\s+(?=\d)/g, '$1 minus ')
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(/\s*=\s*/g, ' equals ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Only English is read out: an English voice makes nonsense of Polish or Urdu. */
export function isEnglish(text) {
  if (/[^\s\u0020-\u024f\u2000-\u22ff]/.test(text)) return false;
  const words = text.toLowerCase().replace(/’/g, "'");
  const english = new Set(
    words.match(
      /\b(the|and|you|your|with|what|which|how|this|that|these|have|does|did|when|where|why|who|many|much|then|there|from|they|them|show|read|count|look|draw|write|think|tell|ask|together|again|eat|into|pieces|number|numbers|times|would|could|should|because|it's|i'm|let's|don't|we're|you're|multiply|divide|add|adds|adding|subtract|make|makes|left|same|first|each|every|answer|right)\b/g
    ) || []
  ).size; // words that stand in no other language
  const all = new Set(words.match(/\p{L}[\p{L}']*/gu)).size; // each word once, and no numbers: "What is 1/4 + 2/4?"
  return english >= (all < 8 ? 1 : 2);
}

/** The text of a box, sums included: what a screen reader would say stands in aria-label. */
export function wordsOf(box) {
  const copy = box.cloneNode(true);
  copy.querySelectorAll('.pa-say-name, .pa-listen, annotation, .katex-html').forEach((e) => e.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((e) => e.replaceWith(` ${e.getAttribute('aria-label')} `));
  copy.querySelectorAll('ol').forEach((list) => {
    [...list.children].forEach((step, n) => step.prepend(`${(list.start ?? 1) + n}. `)); // the number, as it's seen
  });
  copy.querySelectorAll('li, p').forEach((e) => e.textContent.trim() && e.append('. ')); // not a line of the name alone
  copy.querySelectorAll('br, .pa-gap').forEach((e) => e.replaceWith('. '));
  return sayable(copy.textContent).replace(/([.?!:;,])(\s*\.)+/g, '$1');
}

// The device's own English voice, the British one first. Undefined while the browser is still looking for its voices.
function voiceHere() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const english = voices.filter((voice) => voice.localService && /^en([-_]|$)/i.test(voice.lang));
  return english.find((voice) => /^en[-_]GB/i.test(voice.lang)) ?? english[0];
}

/** Tells `onChange` whether there's a voice for what `fits`, now and once the browser has found its voices. Returns its end. */
export function offerVoice(onChange, fits) {
  const look = () => onChange(Boolean(voiceHere()) && fits());
  look();
  window.speechSynthesis?.addEventListener?.('voiceschanged', look);
  return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', look);
}

/** The same for a box: it can be read out when its words are English. */
export const offer = (box, onChange) => offerVoice(onChange, () => isEnglish(wordsOf(box)));

/** Reads the parts one after the other, each as a sentence of its own. `onPart(n)` says which, and -1 when it's over. */
export function readOut(parts, onPart) {
  window.speechSynthesis.cancel();
  parts.forEach((text, n) => {
    const words = new SpeechSynthesisUtterance(text);
    words.voice = voiceHere();
    words.lang = words.voice.lang;
    words.rate = 0.9;
    words.onstart = () => onPart(n);
    words.onerror = () => onPart(-1);
    if (n === parts.length - 1) words.onend = () => onPart(-1);
    window.speechSynthesis.speak(words);
  });
}

/** For when the box goes away. */
export const quiet = () => window.speechSynthesis?.cancel();

/** One press starts, the next one stops. Only one box speaks at a time; leaving the page stops it (call speechSynthesis.cancel()). */
export function listen(button, onChange) {
  const starts = button.getAttribute('aria-pressed') !== 'true';
  window.speechSynthesis.cancel();
  if (!starts) return onChange(false);
  const words = new SpeechSynthesisUtterance(wordsOf(button.closest('.pa-say')));
  words.voice = voiceHere();
  words.lang = words.voice.lang;
  words.rate = 0.9;
  words.onend = words.onerror = () => onChange(false);
  onChange(true);
  window.speechSynthesis.speak(words);
}
