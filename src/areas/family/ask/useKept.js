// Keeps a piece of a talk in the tab at every change (draft.js). A new talk gets another key with its first question: then the
// old one is forgotten.
// Area: family

import { useEffect, useRef } from 'react';
import { keep } from './draft';

export default function useKept(key, value) {
  const before = useRef(key);
  useEffect(() => {
    if (before.current !== key) keep(before.current, null);
    before.current = key;
    keep(key, value);
  });
}
