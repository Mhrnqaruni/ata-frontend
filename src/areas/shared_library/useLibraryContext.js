// The shell's space as the library reads it: the sidebar's Library entry, the Library page and the question step's
// import all ask whether this tab works in an organisation (libraryContext.js has the rule).
// Area: shared_library

import { useMemo } from 'react';
import { useSpace } from '../organizations/SpaceProvider';
import { libraryContext } from './libraryContext';

/** { organization, inOrganization, isAdmin }: nothing outside the teacher shell, and nothing in Personal. */
export function useLibraryContext() {
  const shell = useSpace();
  return useMemo(() => libraryContext(shell), [shell]);
}
