// What every parent page knows (Phase 1.71): the parent's children, the child this page is about, and announce(), which
// tells a screen reader what changed. shell/ParentShell.jsx gives it.
// Area: family

import { createContext, useContext } from 'react';

export const FamilyContext = createContext(null);

/** { child, children, announce }: `child` is null while there is none; `children` are the active ones. */
export function useFamily() {
  const family = useContext(FamilyContext);
  if (!family) throw new Error('useFamily must be used inside ParentShell');
  return family;
}
