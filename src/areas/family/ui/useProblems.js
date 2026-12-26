// A form's mistakes (Phase 1.71, design rule 2): they show only after the page's button was pressed, the first field with a
// mistake gets the cursor, and what was put right loses its red words while typing. Also where the cursor starts, and Enter.
// Area: family

import { useEffect, useRef, useState } from 'react';

/** For a form's onKeyDown: Enter goes to the next field that's still empty, and in the last one presses the button. */
export function enterGoesOn(event) {
  if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return;
  const fields = [...event.currentTarget.querySelectorAll('input:not([hidden]):not([type="checkbox"]), select')];
  const next = fields.slice(fields.indexOf(event.target) + 1).find((field) => !field.value);
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/**
 * { wrong, refs, stop, clear }. `names` are the fields from top to bottom; `stop(problems)` shows them and says whether
 * there are any; `clear(name)` takes one away. Once `start` is true, the first empty field gets the cursor, but not on a
 * phone, where the keyboard would cover the page before it's read (design A11).
 */
export default function useProblems(names, { start = false } = {}) {
  const [wrong, setWrong] = useState({});
  const [first, setFirst] = useState(null); // { name }, a new object for every press
  const nodes = useRef({});
  const refs = useRef(null);
  refs.current ??= Object.fromEntries(names.map((name) => [name, (node) => (nodes.current[name] = node)]));
  useEffect(() => {
    if (first) nodes.current[first.name]?.focus();
  }, [first]);
  const fields = useRef(names);
  useEffect(() => {
    if (!start || !window.matchMedia?.('(pointer: fine)').matches) return;
    const empty = fields.current.map((name) => nodes.current[name]).find((node) => node && !node.value);
    empty?.focus({ preventScroll: true });
  }, [start]);
  return {
    wrong,
    refs: refs.current,
    stop(problems) {
      setWrong(problems);
      const name = names.find((field) => problems[field]);
      if (name) setFirst({ name });
      return Boolean(name);
    },
    clear: (name) => setWrong((now) => (now[name] ? { ...now, [name]: '' } : now)),
  };
}
