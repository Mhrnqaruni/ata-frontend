// Copies text to the clipboard and remembers what was copied for 2 s, so its button can say "Copied" (design.md §3.6,
// §6: "Copied" swaps in place). A copy that fails says so in a snackbar, as Help back in's link does.
// Area: owner

import { useEffect, useRef, useState } from 'react';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { PAGE } from './voucherWords';

const SHOWN_MS = 2000;

export default function useCopy() {
  const { showSnackbar } = useSnackbar();
  const [copied, setCopied] = useState(''); // the key of what was copied last, for 2 s
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(key, text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      showSnackbar(PAGE.copyFailed, 'error');
      return;
    }
    setCopied(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(''), SHOWN_MS);
  }

  return { copied, copy };
}
