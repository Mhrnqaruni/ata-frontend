// The sign-in and register page layout: a brand story panel beside the logo and form card, plus a theme switch.
// Area: identity

import React, { Suspense, lazy, useEffect } from 'react';
import { useMediaQuery } from '@mui/material';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import { useThemeMode } from '../../hooks/useThemeMode';
import logo from '../../assets/mst_logo_no_bg.png';
import './auth.css';
import './signIn.css';

// The pictures come after the form, so nobody waits for them. One that doesn't come leaves its half plainly blue.
const picture = (load) => lazy(() => load().catch(() => ({ default: () => null })));
const GradingLine = picture(() => import('./GradingLine'));
const BothSides = picture(() => import('./BothSides'));

// Only a computer has it: a phone and a tablet show the card alone, and don't load it.
const OnComputers = () => (useMediaQuery('(min-width: 1024px)', { noSsr: true }) ? <BothSides /> : null);

/**
 * The sign-in surface, in two halves like the Moby Argus sign-in:
 *   left  — a deep brand panel (the logo's blue → violet) with the grading story drawn tall, sized to the screen
 *           height so the page never scrolls on a laptop or desktop;
 *   right — the theme's ground with the logo and one liquid-glass card.
 * Below 1024px the halves stack: the sign-in first, the story under it. The form comes first in the DOM, so the
 * keyboard reaches it before the animation; the theme switch comes last.
 *
 * `shared`: a page that parents and teachers share (design C1 of Phase 1.71's follow-up; signIn.css). MySmartTeach at
 * home and at school stands beside it. `title` is plain text, or a heading of its own (the parts' <Title>).
 */
export default function AuthFrame({ shared = false, title, description, children }) {
  const { mode, toggleThemeMode } = useThemeMode();
  const next = mode === 'dark' ? 'light' : 'dark';
  const tab = typeof title === 'string' ? title : '';
  useEffect(() => {
    if (!tab) return undefined; // the parts' <Title> names the browser's tab itself
    const before = document.title;
    document.title = `${tab} · MySmartTeach`;
    return () => {
      document.title = before;
    };
  }, [tab]);
  return (
    <div className="mst-auth" data-mode={mode} data-for={shared ? 'all' : undefined}>
      <section className="mst-auth-side">
        <main className="mst-auth-main">
          <img alt="MySmartTeach" className="mst-auth-logo" src={logo} />
          <div className="mst-auth-cardwrap">
            <div className="mst-glass mst-auth-card">
              <header className="mst-auth-head">
                {typeof title === 'string' ? <h1>{title}</h1> : title}
                {description ? <p>{description}</p> : null}
              </header>
              {children}
            </div>
          </div>
        </main>
      </section>
      <aside
        aria-label={shared ? 'MySmartTeach at home and at school' : 'How marking works in MySmartTeach'}
        className="mst-auth-story"
      >
        <Suspense fallback={null}>{shared ? <OnComputers /> : <GradingLine tallFrom={1024} />}</Suspense>
      </aside>
      <button aria-label={`Switch to ${next} mode`} className="mst-auth-theme" onClick={toggleThemeMode} type="button">
        {next === 'dark' ? <DarkModeOutlined aria-hidden="true" /> : <LightModeOutlined aria-hidden="true" />}
        <span>{next === 'dark' ? 'Dark' : 'Light'}</span>
      </button>
    </div>
  );
}
