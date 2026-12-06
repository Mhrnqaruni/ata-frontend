// A file row's ⋯ menu (design §3.3): Share…, a divider and Delete, in a solid menu so the rows never show through it.
// Only the owner and an admin have one; a row with nothing in its menu has no ⋯ at all (fileRules.js's menuItems).
// Area: shared_library

import { Divider, ListItemIcon, Menu, MenuItem } from '@mui/material';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import ShareOutlined from '@mui/icons-material/ShareOutlined';
import { solidPaper } from '../quizzes/library/RowMenu';
import { LIBRARY } from './words';

// anchor: the ⋯ button, or null while closed; file: the row it belongs to; onPick('share' | 'delete').
export default function FileMenu({ anchor, file, onClose, onPick }) {
  return (
    <Menu
      anchorEl={anchor}
      open={Boolean(anchor && file)}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { ...solidPaper, width: 200 } } }}
    >
      <MenuItem onClick={() => onPick('share')} data-mst="library-share">
        <ListItemIcon>
          <ShareOutlined fontSize="small" />
        </ListItemIcon>
        {LIBRARY.share}
      </MenuItem>
      <Divider />
      <MenuItem onClick={() => onPick('delete')} data-mst="library-delete" sx={{ color: 'var(--mst-bad-ink)' }}>
        <ListItemIcon>
          <DeleteOutline fontSize="small" />
        </ListItemIcon>
        {LIBRARY.delete}
      </MenuItem>
    </Menu>
  );
}
