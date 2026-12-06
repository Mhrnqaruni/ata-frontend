// The switch between teacher and parent mode as a hook: the account menu's item and the Settings page's Parent mode row
// both use it. It turns a mode on the first time, remembers the page last open in each mode, and goes there.
// Area: identity

import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';

/** Whether a path is in the parent space. */
export const inParentSpace = (pathname) => pathname === '/family' || pathname.startsWith('/family/');

/** Mode selection never mutates the original role or grants school membership. Returns { select, pending, error, parent }. */
export default function useModeSwitch({ onSelected } = {}) {
  const { user, enableMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const parent = inParentSpace(location.pathname);

  async function select(mode) {
    setPending(true);
    setError('');
    try {
      if (!hasMode(user, mode)) await enableMode(mode);
      const currentMode = parent ? 'parent' : 'teacher';
      let destination = mode === 'parent' ? '/family' : '/';
      try {
        sessionStorage.setItem(`mst.route.${user.id}.${currentMode}`, location.pathname + location.search);
        const saved = sessionStorage.getItem(`mst.route.${user.id}.${mode}`);
        if (
          saved?.startsWith('/') &&
          !saved.startsWith('//') &&
          (mode === 'parent' ? saved.startsWith('/family') : !saved.startsWith('/family'))
        )
          destination = saved;
      } catch {
        /* Navigation still works when browser storage is unavailable. */
      }
      navigate(destination);
      onSelected?.();
    } catch (e) {
      setError(e.response?.data?.detail || e.message || 'Could not switch. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return { select, pending, error, parent };
}
