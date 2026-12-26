// The app's sign-in state: holds the signed-in user and restores the session from the stored token.
// Gives components login, logout, register and enableMode, and follows sign-in or sign-out in other tabs.
// Area: identity

import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import authService from '../services/authService';
import api from '../services/api';
import { resetTeacherSession, sessionGeneration } from '../services/queryCache.js';
import { leaveSide } from '../services/sides.js';
import { leaveSpaces } from '../services/spaces.js';
import { nextTry } from '../services/serverWatch.js';
import * as wizardDraft from '../areas/assessments/wizardDraft.js';

const AuthContext = createContext(null);

// restore()'s replies (Phase 1.69 SOT-5 item 2, R2-Q41). Only a reply that says the sign-in itself is bad signs out: a
// 401 (a bad or expired token) or a 403 (an inactive account). No reply, a 429 or a 5xx keeps the token and asks again,
// so a reload while MySmartTeach is down stays signed in. getMe() keeps the call's own error as its cause.
const callError = (error) => (error?.isAxiosError ? error : (error?.cause ?? error));
export const signsOut = (error) => [401, 403].includes(callError(error)?.response?.status);
export function asksAgain(error) {
  const failed = callError(error);
  if (!failed?.isAxiosError || failed.code === 'ERR_CANCELED') return false;
  const status = failed.response?.status;
  return status === undefined || status === 429 || status >= 500;
}

// The signed-in person, asked again after each answerless try (serverWatch's nextTry) while still wanted.
async function readMe(wanted) {
  for (;;) {
    try {
      return await authService.getMe();
    } catch (error) {
      if (!asksAgain(error) || !wanted()) throw error;
      await nextTry();
      if (!wanted()) throw error;
    }
  }
}
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    // Rebuilds the signed-in user from the stored token; runs at start and when another tab signs in or out.
    const restore = async (initial = false) => {
      const generation = resetTeacherSession({ preserveDrafts: initial && Boolean(localStorage.getItem('authToken')) });
      if (!localStorage.getItem('authToken')) leaveSpaces(); // signed out here or in another tab
      setUser(null);
      setIsAuthLoading(true);
      try {
        if (localStorage.getItem('authToken')) {
          // While it asks again, the page waits as loading, under "back shortly" when the API is down.
          const current = await readMe(() => mounted && generation === sessionGeneration());
          if (mounted && generation === sessionGeneration()) setUser(current);
        }
      } catch (error) {
        if (generation === sessionGeneration() && signsOut(error)) localStorage.removeItem('authToken');
      } finally {
        if (mounted && generation === sessionGeneration()) setIsAuthLoading(false);
      }
    };
    // Another tab's login/logout replaces this tab's entire authenticated cache.
    const changed = (event) => {
      if (event.key === 'authToken' || event.key === null) void restore();
      else if (event.key === 'mst-account-update') void refreshName();
    };
    void restore(true);
    const expired = () => {
      setUser(null);
      setIsAuthLoading(false);
    };
    const refreshName = async () => {
      const g = sessionGeneration();
      try {
        const current = await authService.getMe();
        if (mounted && g === sessionGeneration()) setUser(current);
      } catch {
        /* Existing auth interceptor owns expiration. */
      }
    };
    window.addEventListener('mst-account-changed', refreshName);
    window.addEventListener('storage', changed);
    window.addEventListener('mst-session-expired', expired);
    return () => {
      mounted = false;
      window.removeEventListener('mst-account-changed', refreshName);
      window.removeEventListener('storage', changed);
      window.removeEventListener('mst-session-expired', expired);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const generation = resetTeacherSession();
    setUser(null);
    localStorage.removeItem('authToken');
    setIsAuthLoading(true);
    try {
      const { access_token } = await authService.login(email, password);
      if (generation !== sessionGeneration()) throw new Error('Sign-in was superseded. Please try again.');
      localStorage.setItem('authToken', access_token);
      const current = await authService.getMe();
      if (generation !== sessionGeneration()) throw new Error('Sign-in was superseded. Please try again.');
      wizardDraft.read(current.id); // another account's kept set-up goes now (SOT-5)
      setUser(current);
      return current;
    } catch (error) {
      if (generation === sessionGeneration()) localStorage.removeItem('authToken');
      throw error;
    } finally {
      if (generation === sessionGeneration()) setIsAuthLoading(false);
    }
  }, []);
  const logout = useCallback(() => {
    resetTeacherSession();
    leaveSpaces(); // the tab's space goes and the organisation's name with it; only its id is kept for next time
    leaveSide(); // the device keeps its side, so /login is as light or dark as it was here (Phase 1.71)
    wizardDraft.clear(); // signing out keeps no set-up; an expiry (a 401) does, to come back to (SOT-5)
    setUser(null);
    setIsAuthLoading(false);
    localStorage.removeItem('authToken');
    navigate('/login');
  }, [navigate]);
  const enableMode = useCallback(async (mode) => {
    const generation = sessionGeneration();
    const { data } = await api.put(`/api/auth/modes/${mode}`);
    if (generation !== sessionGeneration()) throw new Error('Your session changed. Please sign in again.');
    setUser(data);
    return data;
  }, []);
  const register = useCallback((payload) => authService.register(payload), []);
  // Signs in afresh while staying signed in, for a page that wants a new sign-in: a wrong password changes nothing.
  const email = user?.email;
  const renewSignIn = useCallback(
    async (password) => {
      const { access_token } = await authService.login(email, password);
      localStorage.setItem('authToken', access_token);
    },
    [email]
  );
  // Reads the account again, returning it: joining through an invite link gives a parent-only account teacher mode.
  const refreshUser = useCallback(async () => {
    const generation = sessionGeneration();
    const current = await authService.getMe();
    if (generation === sessionGeneration()) setUser(current);
    return current;
  }, []);
  const value = useMemo(
    () => ({
      ...{ user, isAuthenticated: !!user, isAuthLoading },
      ...{ login, renewSignIn, logout, register, enableMode, refreshUser },
    }),
    [user, isAuthLoading, login, renewSignIn, logout, register, enableMode, refreshUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
