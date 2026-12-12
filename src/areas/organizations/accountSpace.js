// What the account button and the "Working in" rows say about the space (Phase 1.61, SOT-5, design §3.5): the button's
// space line and label, the school badge (an organisation only) and the rows. Pure, so it is tested.
// Area: organizations

import { SPACES } from './words';

/**
 * `shell` is useSpace()'s value (null in parent mode, where the button stays as it is) and `name` the teacher's name.
 * `badge` is the school's name when the avatar carries its monogram: only in an organisation, a cue that isn't colour.
 */
export function accountSpace(shell, name) {
  if (!shell) return { line: null, label: `Account: ${name}`, badge: null };
  const school = shell.space?.id ? (shell.space.name ?? SPACES.unnamed) : null;
  const line = school ?? SPACES.personal;
  return { line, label: `Account: ${name}, ${line}`, badge: school };
}

/** The "Working in" rows: Personal, and the teacher's organisation when they are in one. */
export function spaceRows(organization) {
  const rows = [{ key: 'personal', id: null, name: SPACES.personal, isOrganization: false }];
  if (organization)
    rows.push({ key: 'organization', id: organization.id, name: organization.name, isOrganization: true });
  return rows;
}
