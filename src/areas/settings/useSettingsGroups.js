// The Settings groups and sections this teacher sees now, for the sidebar and the page (Phase 1.61, SOT-3, SOT-4): read
// from the space this tab works in and from whether plans have launched.
// Area: settings

import { useSpace } from '../organizations/SpaceProvider';
import { usePlanMe } from './queries';
import { settingsGroups } from './sections';

export function useSettingsGroups() {
  const shell = useSpace();
  const plan = usePlanMe();
  const organization = shell?.organization;
  // The school's sections show only while this tab works in it: in Personal there is no Organisation section (R4).
  const inOrganisation = Boolean(organization) && shell.space?.id === organization.id;
  // Until the server says which role they have there, the stored space has none: Members isn't missing yet, it's unknown.
  const roleKnown = organization?.role != null;
  const groups = settingsGroups({
    launched: plan.launched,
    inOrganisation,
    admin: organization?.role === 'admin',
    schoolName: inOrganisation ? organization.name : '',
  });
  return { groups, visible: groups.flatMap((group) => group.ids), inOrganisation, roleKnown, shell, plan };
}
