// The Library page at /library (design §3.3): an organisation's shared files in two tabs, My files and Shared with me (?tab=shared).
// Add file, a search, rows that open the file, Download, and ⋯ for Share… and Delete. In Personal an old address goes to Home.
// Area: shared_library

import { useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Box, Button, Tab, Tabs, Typography } from '@mui/material';
import LibraryBooksOutlined from '@mui/icons-material/LibraryBooksOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import { useSnackbar } from '../../hooks/useSnackbar';
import { deleteFile, refusalOf, shareFile } from '../../services/sharedLibraryService';
import { layoutFor } from '../quizzes/library/rows';
import SearchField from '../quizzes/library/SearchField';
import { useWidth } from '../quizzes/library/useWidth';
import ShareDialog from '../organizations/share/ShareDialog';
import { SHARE } from '../organizations/share/shareWords';
import AddFileDialog from './AddFileDialog';
import FileMenu from './FileMenu';
import FilesTable from './FilesTable';
import { PAGE_SIZE, TABS, fileTab, filterFiles, newestFirst, othersOnly, refusalWords, viewFor } from './fileRules';
import { refreshFiles, useFiles } from './queries';
import { useFileActions } from './useFileActions';
import { useLibraryContext } from './useLibraryContext';
import { LIBRARY } from './words';

// What the table says when a search finds nothing.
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

// organization: { id, name }; isAdmin: the teacher administers it.
function LibraryBody({ organization, isAdmin }) {
  const [params, setParams] = useSearchParams();
  const tab = fileTab(params);
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [menu, setMenu] = useState({ anchor: null, file: null }); // the open ⋯ menu and its row
  const [dialog, setDialog] = useState(null); // { kind: 'add' } or { kind: 'share' | 'delete', file }
  const [removal, setRemoval] = useState({ busy: false, error: '' });
  const [measure, width] = useWidth();
  const { showSnackbar } = useSnackbar();
  const actions = useFileActions();
  const files = useFiles(viewFor(tab));
  const list = useMemo(() => {
    const own = files.data ?? [];
    return newestFirst(tab === TABS.shared ? othersOnly(own) : own);
  }, [files.data, tab]);
  const search = text.trim();
  const rows = useMemo(() => filterFiles(list, search), [list, search]);
  const nothingHere = files.isSuccess && list.length === 0; // an empty list of its own, not a search that found nothing

  const setTab = (next) => {
    setParams(next === TABS.shared ? { tab: next } : {});
    setLimit(PAGE_SIZE);
  };
  const closeMenu = () => setMenu({ anchor: null, file: null });
  const pick = (kind) => {
    setRemoval({ busy: false, error: '' });
    setDialog({ kind, file: menu.file });
    closeMenu();
  };
  const added = () => {
    setDialog(null);
    setText('');
    setTab(TABS.mine); // the new file is first in My files
    void refreshFiles();
    showSnackbar(LIBRARY.addedToast, 'success');
  };
  const saved = (message) => {
    setDialog(null);
    void refreshFiles();
    showSnackbar(message, 'success');
  };
  // The Share dialog's change ({ scope, userIds }): a refusal says what went wrong in the error's own message.
  const share = async (target, change) => {
    try {
      await shareFile(target.id, change);
    } catch (error) {
      error.message = refusalWords(refusalOf(error), SHARE.failed);
      throw error;
    }
  };
  const remove = async () => {
    setRemoval({ busy: true, error: '' });
    try {
      await deleteFile(dialog.file.id);
    } catch (error) {
      const reason = refusalOf(error);
      if (reason !== 'gone') {
        setRemoval({ busy: false, error: refusalWords(reason, LIBRARY.deleteFailed) }); // gone already is as good as deleted
        return;
      }
    }
    setDialog(null);
    void refreshFiles();
    showSnackbar(LIBRARY.deleted, 'success');
  };

  const addButton = (
    <Button
      size="large"
      variant="contained"
      startIcon={<UploadFileOutlined />}
      data-mst="library-add"
      onClick={() => setDialog({ kind: 'add' })}
    >
      {LIBRARY.add}
    </Button>
  );
  const file = dialog?.file;

  return (
    <Box
      ref={measure}
      sx={{ minWidth: 0, '& .mst-page-head': { mb: '12px' }, '& .mst-page-head-text': { flexBasis: 'auto' } }}
    >
      <PageHeader title={LIBRARY.title} actions={addButton} />
      <Box sx={{ display: 'grid', gap: 1.5, justifyItems: 'start', mb: '12px' }}>
        <Tabs value={tab} onChange={(_, next) => setTab(next)} aria-label={LIBRARY.tabs}>
          <Tab value={TABS.mine} label={LIBRARY.mine} data-mst="library-tab-mine" />
          <Tab value={TABS.shared} label={LIBRARY.shared} data-mst="library-tab-shared" />
        </Tabs>
        {nothingHere ? null : (
          <SearchField
            value={text}
            onChange={(next) => {
              setText(next);
              setLimit(PAGE_SIZE);
            }}
            label={LIBRARY.search}
          />
        )}
      </Box>
      {nothingHere ? (
        <EmptyState
          icon={<LibraryBooksOutlined />}
          title={tab === TABS.mine ? LIBRARY.noneMine : LIBRARY.noneShared}
          action={tab === TABS.mine ? addButton : null}
        >
          {tab === TABS.mine ? LIBRARY.noneMineLine : LIBRARY.noneSharedLine}
        </EmptyState>
      ) : (
        <>
          <FilesTable
            rows={rows.slice(0, limit)}
            layout={layoutFor(width)}
            tab={tab}
            now={new Date()}
            isAdmin={isAdmin}
            state={{
              loading: files.isPending,
              error: files.isError,
              onRetry: () => files.refetch(),
              empty: <NothingMatches text={search} onClear={() => setText('')} />,
            }}
            onOpen={actions.open}
            onDownload={actions.download}
            onMenu={(row, anchor) => setMenu({ anchor, file: row })}
          />
          {rows.length > limit ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
              <Button variant="outlined" onClick={() => setLimit((now) => now + PAGE_SIZE)}>
                {LIBRARY.showMore}
              </Button>
            </Box>
          ) : null}
        </>
      )}
      <FileMenu anchor={menu.anchor} file={menu.file} onClose={closeMenu} onPick={pick} />
      {dialog?.kind === 'add' ? (
        <AddFileDialog organization={organization} onClose={() => setDialog(null)} onAdded={added} />
      ) : null}
      {dialog?.kind === 'share' ? (
        <ShareDialog
          kind="file"
          title={file.name}
          organization={organization}
          current={file.share.kind === 'none' ? null : file.share}
          owner={file.mine ? null : { id: file.ownerId, name: file.ownerName }}
          onSave={(change) => share(file, change)}
          onSaved={saved}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <ConfirmationModal
          open
          title={LIBRARY.deleteTitle(file.name)}
          description={file.mine ? LIBRARY.deleteLine : LIBRARY.deleteOthersLine(file.ownerName)}
          confirmLabel={LIBRARY.deleteConfirm}
          busyLabel={LIBRARY.deleting}
          busy={removal.busy}
          error={removal.error}
          onClose={() => setDialog(null)}
          onConfirm={remove}
        />
      ) : null}
    </Box>
  );
}

export default function SharedLibraryPage() {
  const { organization, inOrganization, isAdmin } = useLibraryContext();
  return inOrganization ? <LibraryBody organization={organization} isAdmin={isAdmin} /> : <Navigate to="/" replace />;
}
