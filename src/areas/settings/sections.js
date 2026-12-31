// Which Settings sections a teacher sees, how the sidebar groups them and where each lives (Phase 1.53, Phase 1.61 SOT-3,
// SOT-4, design §3.1, §3.3). The groups follow the space this tab works in, not membership. Pure, so it is tested.
// Area: settings

import { SET } from './words';

/** Every section the page can open, in the order the Personal list shows them. */
export const SECTION_IDS = ['account', 'work', 'plan', 'usage', 'members', 'organisation', 'appearance', 'switch'];

export const SETTINGS_PATH = '/settings';
export const sectionPath = (id) => `${SETTINGS_PATH}/${id}`;

/** True on /settings and its sections: the sidebar swaps its menu for the Settings sections there. */
export const inSettings = (pathname) => pathname === SETTINGS_PATH || pathname.startsWith(`${SETTINGS_PATH}/`);

/**
 * The sidebar's and the phone list's groups, each `{ key, label, ids }`, labelled by the space (design §3.1):
 * - Personal: one group, "Personal": Account, Plan and billing, Usage, Appearance (the plan and usage after launch);
 * - an organisation: "Your account" (Account, Usage, Appearance, with no Plan and billing: the plan belongs to the
 *   school and shows once, in Organisation) and then the school's group.
 * "My work" comes right after Account in both, for a teacher who has a second place for it (`work`, Phase 1.58).
 * The first group ends with "Switch to parent" (Phase 1.71, design A10).
 * `inOrganisation` means this tab works in the organisation, not just that the teacher belongs to one.
 */
export function settingsGroups({ launched, inOrganisation, work = false, admin = false, schoolName = '' }) {
  const account = work ? ['account', 'work'] : ['account'];
  const usage = launched ? ['usage'] : [];
  if (!inOrganisation) {
    return [
      {
        key: 'personal',
        label: SET.groups.personal,
        ids: [...account, ...(launched ? ['plan'] : []), ...usage, 'appearance', 'switch'],
      },
    ];
  }
  return [
    { key: 'account', label: SET.groups.account, ids: [...account, ...usage, 'appearance', 'switch'] },
    { key: 'school', label: schoolName, ids: [...(admin ? ['members'] : []), 'organisation'] },
  ];
}

/** The section ids this teacher sees, in the groups' order. */
export const visibleSections = (options) => settingsGroups(options).flatMap((group) => group.ids);

/**
 * The section a URL's last segment names, or null when it isn't one this teacher has.
 * In an organisation the plan is the school's, so the notices' links to Plan and billing open Organisation (design §3.3).
 */
export function sectionFor(segment, visible) {
  if (visible.includes(segment)) return segment;
  if (segment === 'plan' && visible.includes('organisation')) return 'organisation';
  return null;
}

/** Where a section the teacher can't see goes: the first one they can on wide screens, the list on phones. */
export const fallbackPath = (visible, wide) => (wide ? sectionPath(visible[0] ?? 'account') : SETTINGS_PATH);
