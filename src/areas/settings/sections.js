// Which Settings sections a teacher sees, and where each lives (Phase 1.53, design §3.2, SOT-20.1, SOT-21.7): Account and
// Appearance always, Organisation in one, and Plan and billing and Usage only after launch. Pure, so it is tested.
// Area: settings

/** In the order of design §3.2's list. */
export const SECTION_IDS = ['account', 'plan', 'usage', 'organisation', 'appearance'];

export const SETTINGS_PATH = '/settings';
export const sectionPath = (id) => `${SETTINGS_PATH}/${id}`;

/** The section ids this teacher sees: `launched` is whether plans have launched, `inOrganisation` whether they are in one. */
export function visibleSections({ launched, inOrganisation }) {
  return SECTION_IDS.filter((id) => {
    if (id === 'plan' || id === 'usage') return Boolean(launched);
    if (id === 'organisation') return Boolean(inOrganisation);
    return true;
  });
}

/** The section a URL's last segment names, or null when it isn't one this teacher has (the page then opens Account). */
export const sectionFor = (segment, visible) => (visible.includes(segment) ? segment : null);
