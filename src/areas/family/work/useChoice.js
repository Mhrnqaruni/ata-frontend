// What a parent chose in a child's work: the pressed kind, which stands in the page's address, and the words to look for.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { KINDS, wordOf } from './findRules';

const AFTER_TYPING = 350; // ms after the last letter

/**
 * { kind, word, typed }: `typed` stands in the field, `word` is what's looked for. The rest are the presses. "Back" finds
 * kind and word again. The word is kept only with this step of the browser's history: it can be about something private,
 * and an address is written down in many places.
 */
export default function useChoice() {
  const { key, search, state } = useLocation();
  const way = useNavigationType();
  const navigate = useNavigate();
  const asked = new URLSearchParams(search).get('show');
  const kind = KINDS.some(({ value }) => value === asked) ? asked : 'all';
  const word = state?.word ?? '';
  const [typed, setTyped] = useState(word);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);
  // The bar and the browser's own arrows change the words without the field.
  useEffect(() => {
    if (way === 'REPLACE') return;
    clearTimeout(timer.current);
    setTyped(word);
  }, [key, way, word]);

  function show(nextKind, text) {
    clearTimeout(timer.current);
    const next = wordOf(text);
    if (nextKind === kind && next === word) return;
    const address = { search: nextKind === 'all' ? '' : `?show=${nextKind}` };
    navigate(address, { replace: true, state: { ...state, word: next } });
  }
  function type(text) {
    setTyped(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(kind, text), AFTER_TYPING);
  }
  function clear(nextKind = kind) {
    setTyped('');
    show(nextKind, '');
  }
  return {
    kind,
    word,
    typed,
    type,
    clear,
    press: (nextKind) => show(nextKind, typed),
    lookNow: () => show(kind, typed),
    everything: () => clear('all'),
  };
}
