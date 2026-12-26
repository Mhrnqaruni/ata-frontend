// "Back to app" in Settings (Phase 1.61, SOT-3, design §3.1): the last page this tab had open outside Settings, kept in
// sessionStorage for each teacher and space, so the link works after clicks inside Settings, a reload or a redirect.
// Area: settings

import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useSpace } from '../organizations/SpaceProvider';
import { HOME, backKey, readBack, rememberBack } from './backToApp';

function useBackKey() {
  const { user } = useAuth();
  const spaceId = useSpace()?.space?.id ?? null;
  return backKey(user?.id, spaceId);
}

/** For the teacher shell: notes each page outside Settings as it opens. */
export function useRememberPage() {
  const location = useLocation();
  // Read when the page changes, so a space switch that lands a render before the new page can't file the old one.
  const key = useRef('');
  key.current = useBackKey();
  useEffect(() => {
    rememberBack(window.sessionStorage, key.current, location);
  }, [location]);
}

/** Where "Back to app" goes: the remembered page, or Home. It is read again after every page change. */
export function useBackToApp() {
  useLocation();
  return readBack(window.sessionStorage, useBackKey()) ?? HOME;
}
