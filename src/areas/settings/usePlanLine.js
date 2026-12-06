// The account menu's plan line as a hook (Phase 1.53, design §3.1): worked out from the shell's plan read, for the space
// this tab works in. Null in parent mode and before launch.
// Area: settings

import { useSpace } from '../organizations/SpaceProvider';
import { planLine } from './planLine';
import { usePlanMe } from './queries';

export function usePlanLine() {
  const { me } = usePlanMe();
  const shell = useSpace();
  return planLine(me, { organisation: Boolean(shell?.space?.id) });
}
