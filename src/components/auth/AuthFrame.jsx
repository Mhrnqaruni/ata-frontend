// The frame of the way in, which stays while its pages change (K1 to K4 of Phase 1.71's second follow-up): on the right the
// logo and one glass card, which the open page fills (AuthCard.jsx); on the left, on a computer, a picture (AuthStory.jsx).
// Area: identity

import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useMediaQuery } from '@mui/material';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import { useThemeMode } from '../../hooks/useThemeMode';
import logo from '../../assets/mst_logo_no_bg.png';
import { Coming, InFrame } from './AuthCard';
import AuthStory from './AuthStory';
import useCardChange from './useCardChange';
import './auth.css';
import './signIn.css';

/**
 * Its pages are the routes inside it (EntryRoutes.jsx), or `children` where one page has a frame of its own.
 * The card comes first in the DOM, so the keyboard reaches it before the picture; the light/dark switch comes last.
 */
export default function AuthFrame({ children = <Outlet /> }) {
  const { mode, toggleThemeMode } = useThemeMode();
  const next = mode === 'dark' ? 'light' : 'dark';
  const { card, page, say } = useCardChange();
  const wide = useMediaQuery('(min-width: 1024px)', { noSsr: true }); // a phone and a tablet don't load the pictures
  return (
    <div
      className="mst-auth"
      data-mode={mode}
      data-for={page?.shared ? 'all' : undefined}
      data-empty={page ? undefined : ''}
    >
      <section className="mst-auth-side">
        <main className="mst-auth-main">
          <img alt="MySmartTeach" className="mst-auth-logo" src={logo} />
          <div className="mst-auth-cardwrap">
            <div className="mst-glass mst-auth-card" ref={card}>
              <InFrame.Provider value={say}>
                <Suspense fallback={<Coming />}>{children}</Suspense>
              </InFrame.Provider>
            </div>
          </div>
        </main>
      </section>
      {wide ? <AuthStory beside={page?.beside} /> : null}
      <button aria-label={`Switch to ${next} mode`} className="mst-auth-theme" onClick={toggleThemeMode} type="button">
        {next === 'dark' ? <DarkModeOutlined aria-hidden="true" /> : <LightModeOutlined aria-hidden="true" />}
        <span>{next === 'dark' ? 'Dark' : 'Light'}</span>
      </button>
    </div>
  );
}
