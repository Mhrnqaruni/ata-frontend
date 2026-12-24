// A child on the parent side (Phase 1.71, design A5, A12 and C11): what's missing of first name and school year, in words,
// and the saves. The sign-up form, the short form of the other side, "Add a child" and the child's pages share them.
// Area: family

import { queryClient, sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';

/** { name, year } holding the words for whatever is missing. */
export function childProblems({ name, year }) {
  return {
    ...(name.trim() ? {} : { name: 'Type your child’s first name.' }),
    ...(year ? {} : { year: 'Choose a school year.' }),
  };
}

/** Every page reads the children again. */
const readAgain = (userId) =>
  queryClient.invalidateQueries({ queryKey: familyKeys.children(sessionGeneration(), userId) });

/**
 * Saves a child's first name and year under `id`, so sending it twice makes one. `edit` changes a child that exists.
 * Resolves to the child's id.
 */
export async function saveChildDetails({ id, name, year }, { userId, edit = false }) {
  await familyApi.saveChild(id, { displayName: name.trim(), gradeLevel: year }, { edit });
  if (userId) await readAgain(userId);
  return id;
}

/** Changes only what `part` names on a child that exists, such as { helps } or { subjects }: the rest stays as it is. */
export async function saveChildPart(id, part, userId) {
  await familyApi.saveChild(id, part, { edit: true });
  await readAgain(userId);
}
