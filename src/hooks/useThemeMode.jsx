// Light or dark for the app's two looks (services/look.js), the school side's and the parent side's (Phase 1.71): the
// address says which one is worn, each remembers its own choice, and the page root's attributes tell the stylesheets.
// Area: platform

import React, { createContext, useContext, useState, useMemo, useLayoutEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { LOOKS, keepMode, keptMode, lookOf, memoryOf } from '../services/look';

const ThemeModeContext = createContext(null);

/** Puts a look on the page root, so the stylesheets follow. */
function wear(look, mode) {
  const root = document.documentElement;
  root.setAttribute('data-theme-mode', mode);
  root.style.colorScheme = mode;
  root.style.background = LOOKS[look].ground[mode];
  if (look === 'parent') root.setAttribute('data-space', 'family');
  // only its own value: the teacher shell sets "org" for an organisation's pages (Phase 1.61)
  else if (root.getAttribute('data-space') === 'family') root.removeAttribute('data-space');
}

/** Inside the router, whose address says which look is worn. */
export const ThemeModeProvider = ({ children }) => {
  const { pathname } = useLocation();
  const [modes, setModes] = useState(() => ({ school: keptMode('school'), parent: keptMode('parent') }));
  const look = lookOf(pathname);
  const memory = memoryOf(pathname); // the pages that both sides share follow the side used last here
  const mode = modes[memory];

  useLayoutEffect(() => {
    wear(look, mode);
  }, [look, mode]);

  // The switch changes what the page follows, and only that memory.
  const toggleThemeMode = useCallback(() => {
    const next = mode === 'light' ? 'dark' : 'light';
    keepMode(memory, next);
    setModes((now) => ({ ...now, [memory]: next }));
  }, [memory, mode]);

  const value = useMemo(() => ({ mode, look, toggleThemeMode }), [mode, look, toggleThemeMode]);
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
};

/** { mode, look, toggleThemeMode } of the look that's worn; `look` is 'parent' or 'school'. */
export const useThemeMode = () => {
  const context = useContext(ThemeModeContext);
  if (!context) throw new Error('useThemeMode must be used within a ThemeModeProvider');
  return context;
};
