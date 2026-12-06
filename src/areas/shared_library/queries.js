// The library's reads (Phase 1.52): the files of a list. They sit in the teacher's query family, so a switch of space
// clears them, and a change made here reads them again (refreshFiles).
// Area: shared_library

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { getFiles } from '../../services/sharedLibraryService';
import { invalidateTeacher, sessionGeneration } from '../../services/queryCache';

const key = (userId, ...rest) => ['teacher', sessionGeneration(), userId, 'sharedLibrary', ...rest];

/** The files of one list: 'mine', 'shared' or 'all' (fileRules.js's viewFor says which a tab asks for). */
export function useFiles(view, { enabled = true } = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, 'files', view),
    queryFn: ({ signal }) => getFiles(view, { signal }),
    enabled: Boolean(user?.id) && enabled,
  });
}

/** Reads every list again, after a file is added, shared or deleted (this tab only: no other tab needs telling). */
export const refreshFiles = () => invalidateTeacher(['sharedLibrary'], false);
