// Shared with me (Phase 1.51 design §3.7): the quizzes colleagues share with the teacher, to search and copy, and for an
// admin also to change who has each or stop it (Share…). Titles aren't links: Make a copy is how to look.
// Area: quizzes

import { useMemo, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import FolderSharedOutlined from '@mui/icons-material/FolderSharedOutlined';
import EmptyState from '../../../components/common/EmptyState';
import ShareDialog from '../../organizations/share/ShareDialog';
import CopyDialog from './CopyDialog';
import LibraryHeader from './LibraryHeader';
import SearchField from './SearchField';
import SharedTable from './SharedTable';
import Toast, { useToast } from './Toast';
import { useSharedQuizzes } from './queries';
import { layoutFor } from './rows';
import { filterShared } from './sharing';
import { setSharing } from './sharingApi';
import { SHARING } from './sharingWords';
import { useWidth } from './useWidth';
import { LIBRARY } from './words';

// What the table says when a search finds nothing in the colleagues' quizzes.
function NothingMatches({ text, onClear }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
      <Typography sx={{ fontSize: 15 }}>{LIBRARY.nothingMatches(text)}</Typography>
      <Button size="small" variant="outlined" onClick={onClear}>
        {LIBRARY.clearSearch}
      </Button>
    </Box>
  );
}

// tabs: the Quizzes page's tabs (LibraryPage); sharing: where the teacher works (sharing.js's sharingContext).
export default function SharedLibrary({ tabs, sharing }) {
  const shared = useSharedQuizzes();
  const [text, setText] = useState('');
  const [copying, setCopying] = useState(null); // the row whose Make a copy window is open
  const [changing, setChanging] = useState(null); // the row whose Share dialog an admin has open
  const [toast, showToast, closeToast] = useToast();
  const [measure, width] = useWidth();
  const search = text.trim();
  const rows = useMemo(() => filterShared(shared.data ?? [], search), [shared.data, search]);
  // Nothing shared at all is an empty state of its own; a search that finds nothing keeps the table and says so.
  const nothingShared = shared.isSuccess && shared.data.length === 0;

  return (
    <Box ref={measure} sx={{ minWidth: 0, '& .mst-page-head': { mb: '12px' } }}>
      <LibraryHeader />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: '12px' }}>
        {tabs}
        {nothingShared ? null : (
          <Box sx={{ ml: { sm: 'auto' }, width: { xs: '100%', sm: 'auto' } }}>
            <SearchField value={text} onChange={setText} label={SHARING.search} />
          </Box>
        )}
      </Box>
      {nothingShared ? (
        <EmptyState icon={<FolderSharedOutlined />} title={SHARING.none}>
          {SHARING.noneLine}
        </EmptyState>
      ) : (
        <SharedTable
          rows={rows}
          layout={layoutFor(width)}
          now={new Date()}
          isAdmin={sharing.isAdmin}
          state={{
            loading: shared.isPending,
            error: shared.isError,
            onRetry: () => shared.refetch(),
            empty: <NothingMatches text={search} onClear={() => setText('')} />,
          }}
          onCopy={setCopying}
          onShare={setChanging}
        />
      )}
      {copying ? (
        <CopyDialog
          key={copying.id}
          quiz={copying}
          shared
          onClose={() => setCopying(null)}
          onCopied={() => {
            setCopying(null);
            showToast(SHARING.copyAdded);
          }}
          onGone={() => shared.refetch()}
        />
      ) : null}
      {changing ? (
        <ShareDialog
          key={changing.id}
          kind="quiz"
          title={changing.title}
          organization={sharing.organization}
          current={changing.sharedWith}
          owner={{ id: changing.sharedById, name: changing.sharedBy }}
          onSave={(choice) => setSharing(changing.id, choice)}
          onSaved={showToast}
          onClose={() => setChanging(null)}
        />
      ) : null}
      <Toast toast={toast} onClose={closeToast} />
    </Box>
  );
}
