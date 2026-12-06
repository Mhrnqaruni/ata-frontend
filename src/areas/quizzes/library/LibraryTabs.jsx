// The two tabs of the Quizzes page in an organisation (Phase 1.51 design §3.7): My quizzes, and Shared with me for what
// colleagues share. The same pill tabs as the results page; the page keeps the choice in the address (?tab=shared).
// Area: quizzes

import { Tab, Tabs } from '@mui/material';
import { TABS } from './sharing';
import { SHARING } from './sharingWords';

// value: TABS.mine or TABS.shared; onChange(tab) is called with the other one.
export default function LibraryTabs({ value, onChange }) {
  return (
    <Tabs value={value} onChange={(_, next) => onChange(next)} aria-label={SHARING.tabs}>
      <Tab value={TABS.mine} label={SHARING.mine} data-mst="tab-mine" />
      <Tab value={TABS.shared} label={SHARING.shared} data-mst="tab-shared" />
    </Tabs>
  );
}
