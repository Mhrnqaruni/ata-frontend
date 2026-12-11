// Where the old /organisation address goes now that the organisation lives in Settings (Phase 1.61, SOT-4, QA Q19): an
// admin to Members, a member to Organisation, and a teacher with no organisation to Account. Pure, so it is tested.
// Area: organizations

import { sectionPath } from '../settings/sections';

/** `organization` is { id, name, role } or null. */
export function organisationTarget(organization) {
  if (!organization) return sectionPath('account');
  return sectionPath(organization.role === 'admin' ? 'members' : 'organisation');
}

/** What the redirect does now: 'wait' for the spaces or the role, 'switch' to the organisation first, or 'go'. */
export function redirectStep({ known, organization, spaceId }) {
  if (known && !organization) return 'go'; // no organisation (or a removed member): Account in Personal
  if (!organization || organization.role == null) return 'wait'; // the server hasn't said who they are there yet
  return spaceId === organization.id ? 'go' : 'switch';
}
