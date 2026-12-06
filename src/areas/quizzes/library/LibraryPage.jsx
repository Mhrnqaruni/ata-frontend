// The quiz list at /quizzes (Phase 1.46; Phase 1.51 design §3.7): in an organisation it has two tabs, My quizzes and the
// colleagues' Shared with me, kept in the address (?tab=shared); anywhere else it's the teacher's own list, as before.
// Area: quizzes

import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSpace } from '../../organizations/SpaceProvider';
import LibraryTabs from './LibraryTabs';
import MyQuizzes from './MyQuizzes';
import SharedLibrary from './SharedLibrary';
import { TABS, libraryTab, sharingContext } from './sharing';

export default function LibraryPage() {
  const shell = useSpace();
  const sharing = useMemo(() => sharingContext(shell), [shell]);
  const [search, setSearch] = useSearchParams();
  const tab = libraryTab(search, sharing.inOrganization);
  // Going back to My quizzes leaves the address bare, so the filters last used come back (useLibraryFilters).
  const tabs = useMemo(
    () =>
      sharing.inOrganization ? (
        <LibraryTabs value={tab} onChange={(next) => setSearch(next === TABS.shared ? { tab: next } : {})} />
      ) : null,
    [sharing.inOrganization, tab, setSearch]
  );
  return tab === TABS.shared ? (
    <SharedLibrary tabs={tabs} sharing={sharing} />
  ) : (
    <MyQuizzes tabs={tabs} sharing={sharing} />
  );
}
