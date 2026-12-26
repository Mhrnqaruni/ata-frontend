// The frame of every page of the parent side (Phase 1.37, S2.3a): it remembers the current child, the last page and, since
// Phase 1.71, that this device and account were last on this side. It fetches the next pages' code, and has the terms dialog.
// Area: family

import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { preloadWhenIdle } from '../../services/preloadPages';
import { rememberSide } from '../../services/sides';
import TermsGate from '../settings/TermsGate';
import { rememberPage } from './familyMemory';
import './family.css';

/** `ahead`: the pages a parent opens next (FamilyRoutes.jsx), fetched while this one is read. */
export default function FamilyArea({ ahead }) {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  useEffect(() => {
    rememberPage(user?.id, pathname, search);
  }, [user?.id, pathname, search]);
  useEffect(() => {
    rememberSide('parent', user.id);
  }, [user.id]);
  useEffect(() => {
    return preloadWhenIdle(ahead);
  }, [ahead]);
  return (
    <>
      <Outlet />
      {/* The terms dialog, the same words as for a teacher (Phase 1.53, design §0): it shows only after launch. */}
      <TermsGate />
    </>
  );
}
