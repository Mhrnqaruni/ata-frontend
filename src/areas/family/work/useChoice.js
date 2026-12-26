// What a parent chose in a child's work: the filters, which stand in the page's address, and the words to look for.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { addressOf, chosenIn, wordOf } from './findRules';

const AFTER_TYPING = 350; // ms after the last letter

/**
 * { chosen, asked, typed }: `chosen` are the filters by name, `asked` is all that's looked for, a word with them, and
 * `typed` stands in the field. The rest are the presses. "Back" finds all of it again. The word and the label are kept only
 * with this step of the browser's history: they can be private, and an address is written down in many places.
 */
export default function useChoice() {
  const { key, search, state } = useLocation();
  const way = useNavigationType();
  const navigate = useNavigate();
  const { word = '', label = '' } = state ?? {};
  const chosen = label ? { ...chosenIn(search), label } : chosenIn(search);
  const [typed, setTyped] = useState(word);
  const timer = useRef(0);
  // show()'s own step, by which she may have typed on; a press on the page's own link replaces the address, too.
  const isOurs = way === 'REPLACE' && state?.word !== undefined;

  useEffect(() => () => clearTimeout(timer.current), []);
  // The bar and the browser's own arrows change the words without the field.
  useEffect(() => {
    if (isOurs) return;
    clearTimeout(timer.current);
    setTyped(word);
  }, [key, isOurs, word]);

  function show(filters, text) {
    clearTimeout(timer.current);
    const next = { word: wordOf(text), label: filters.label ?? '' };
    const address = addressOf(filters);
    if (address === addressOf(chosen) && next.word === word && next.label === label) return;
    navigate({ search: address }, { replace: true, state: { ...state, ...next } });
  }
  function type(text) {
    setTyped(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(chosen, text), AFTER_TYPING);
  }
  function clear(filters = chosen) {
    setTyped('');
    show(filters, '');
  }
  return {
    chosen,
    asked: word ? { ...chosen, word } : chosen,
    typed,
    type,
    /** One filter's new choice; '' takes it off. */
    choose: (name, value) => show({ ...chosen, [name]: value }, typed),
    clear: () => clear(),
    lookNow: () => show(chosen, typed),
    everything: () => clear({}),
  };
}
