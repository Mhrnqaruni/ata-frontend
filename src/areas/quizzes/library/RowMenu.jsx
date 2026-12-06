// A quiz row's ⋯ menu (design.md §3.10; Phase 1.51 §3.7), solid and 220 px wide: its state's first item, then Results,
// Edit questions, Change name, Make a copy, Share or Copy to ⟨Org⟩, Add tag, Archive and Delete.
// Area: quizzes

import { useState } from 'react';
import { Divider, ListItemIcon, Menu, MenuItem } from '@mui/material';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import ContentCopy from '@mui/icons-material/ContentCopy';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import DriveFileRenameOutline from '@mui/icons-material/DriveFileRenameOutline';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import ShareOutlined from '@mui/icons-material/ShareOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import { menuItems } from './rows';
import { sharingItems, sharingLabel } from './sharing';
import { LIBRARY } from './words';

// A solid menu, not glass, so the rows beneath never show through it (L9). Three classes' weight, as app.css makes
// every menu glass with a two-class rule (.MuiPaper-root.MuiMenu-paper).
export const solidPaper = {
  '&&&': { background: 'var(--mst-solid)', WebkitBackdropFilter: 'none', backdropFilter: 'none' },
};

// Each item's words and icon; Start… says Send… for homework.
const ITEMS = {
  again: [LIBRARY.runAgain, ReplayOutlined],
  start: [LIBRARY.startRun, PlayArrowOutlined],
  send: [LIBRARY.sendRun, SendOutlined],
  continue: [LIBRARY.continueEditing, EditNoteOutlined],
  results: [LIBRARY.results, BarChartOutlined],
  edit: [LIBRARY.editQuestions, EditNoteOutlined],
  rename: [LIBRARY.changeName, DriveFileRenameOutline],
  copy: [LIBRARY.makeCopy, ContentCopy],
  tags: [LIBRARY.addTag, LocalOfferOutlined],
  archive: [LIBRARY.archive, ArchiveOutlined],
  unarchive: [LIBRARY.unarchive, UnarchiveOutlined],
};
// Sharing's items (design §3.7, Phase 1.52 §3.1): Share… in an organisation, Copy to ⟨Org⟩ from Personal; sharing.js words them.
const SHARING_ICONS = { share: ShareOutlined, copyToOrg: ApartmentOutlined };

// anchor: the ⋯ button; quiz: its row; sharing: where the teacher works (sharing.js's sharingContext); onPick(action):
// again, start, continue, results, edit, rename, copy, share, copyToOrg, tags, archive, unarchive or delete.
export default function RowMenu({ anchor, quiz, sharing, onClose, onPick }) {
  // The last quiz stays while the menu fades out, so its items don't vanish mid-fade.
  const [kept, setKept] = useState(quiz);
  if (quiz && quiz !== kept) setKept(quiz);
  const shown = quiz || kept;
  const items = shown ? menuItems(shown, sharingItems(shown, sharing)) : [];
  return (
    <Menu
      anchorEl={anchor}
      open={Boolean(anchor && quiz)}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { ...solidPaper, width: 220 } } }}
    >
      {items.map((action) => {
        const [label, Icon] = SHARING_ICONS[action]
          ? [sharingLabel(action, sharing.organization.name), SHARING_ICONS[action]]
          : ITEMS[action === 'start' && shown.mode === 'self_paced' ? 'send' : action];
        return (
          <MenuItem key={action} onClick={() => onPick(action)} sx={{ whiteSpace: 'normal' }}>
            <ListItemIcon>
              <Icon fontSize="small" />
            </ListItemIcon>
            {label}
          </MenuItem>
        );
      })}
      <Divider />
      <MenuItem onClick={() => onPick('delete')} sx={{ color: 'var(--mst-bad-ink)' }}>
        <ListItemIcon>
          <DeleteOutline fontSize="small" />
        </ListItemIcon>
        {LIBRARY.delete}
      </MenuItem>
    </Menu>
  );
}
