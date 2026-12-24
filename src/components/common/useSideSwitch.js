// "Switch to parent" and "Switch to school" (Phase 1.71, want 4), pressed in each side's Settings: one press, and the other
// side opens on its Home. The first time its own short form comes in between (/switch/…).
// Area: identity

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import { sideHome, switchPath } from '../../services/sides';

/** `switchTo('parent' | 'teacher')`. */
export default function useSideSwitch() {
  const { user, enableMode } = useAuth();
  const navigate = useNavigate();
  return (side) => {
    if (!hasMode(user, side)) return navigate(switchPath(side));
    // The account notes its last side, for a new device; the switch never waits for that, and it may fail.
    enableMode(side).catch(() => {});
    return navigate(sideHome(side));
  };
}
