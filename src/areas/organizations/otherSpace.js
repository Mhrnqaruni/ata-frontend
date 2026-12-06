// What the server's other-space refusals say, in the teacher's words (Phase 1.51, S4.5; design §3.11): something in the
// other space, a link across spaces, and a pupil another teacher also teaches.
// Area: organizations

import { currentSpace } from '../../services/spaces.js';
import { NOTES, SPACES } from './words';

let organization = null; // the teacher's organisation, as GET /api/spaces last said

/** The provider tells this when it reads the spaces ({ id, name }, or null for none). */
export const rememberOrganization = (next) => {
  organization = next ? { id: next.id, name: next.name } : null;
};

/** The space the tab isn't in: Personal from an organisation, the organisation from Personal ('' if not known). */
export const otherSpaceName = () => (currentSpace().id ? SPACES.personal : organization?.name || '');

/** The words for a server code, or '' for any other. `otherName` is the other space's name. */
export function refusalWords(code, otherName = otherSpaceName()) {
  if (code === 'OTHER_SPACE') return otherName ? NOTES.otherSpace(otherName) : '';
  if (code === 'LINK_OTHER_SPACE') return NOTES.linkOtherSpace;
  if (code === 'PUPIL_SHARED') return NOTES.pupilShared;
  return '';
}
