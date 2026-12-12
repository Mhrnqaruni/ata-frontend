// The one line under a Settings section's title (Phase 1.61, design §3.1, §3.3, SOT-4, SOT-7): Usage names the space and
// its allowance, Members the school and its plan, Organisation the school. Pure, so it is tested.
// Area: settings

import { SPACES } from '../organizations/words';
import { usageHeader } from './meters';

/** The name of the space this tab works in: the school's, or "Personal". */
export const spaceNameOf = (shell) => (shell?.space?.id ? shell.space.name : SPACES.personal);

/** Members' line: "<school> · <plan name>", or the school alone before plans have launched. */
export const membersLine = (school, planName) => (planName ? `${school} · ${planName}` : school);

/** `me` is this space's plan once plans have launched (null before). Returns the line, or null when there is none. */
export function sectionLine(id, { shell, me }) {
  if (id === 'usage' && me) return usageHeader(me, { space: spaceNameOf(shell) });
  if (id === 'organisation' && shell?.organization) return shell.organization.name;
  return null;
}
