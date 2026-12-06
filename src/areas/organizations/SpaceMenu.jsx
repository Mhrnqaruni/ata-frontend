// The switcher's small menu (design §3.1): Personal and the organisation to switch between, then the organisation's page
// (Manage organisation for an admin, Organisation page for a member: Phase 1.52 design §3.5).
// Area: organizations

import { Divider, ListItemIcon, Menu, MenuItem } from '@mui/material';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import { useNavigate } from 'react-router-dom';
import SpaceChoices from './SpaceChoices';
import { ORGANISATION_PATH } from './paths';
import { useSpace } from './SpaceProvider';
import { orgPageName } from './words';
import './spaces.css';

/** Opens under `anchor` (the switcher's button) until `onClose`. */
export default function SpaceMenu({ anchor, onClose }) {
  const navigate = useNavigate();
  const { isAdmin } = useSpace();
  return (
    <Menu
      anchorEl={anchor}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      className="mst-space-menu"
      data-mst="space-menu"
      onClose={onClose}
      open={Boolean(anchor)}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    >
      <SpaceChoices onDone={onClose} />
      <Divider />
      <MenuItem
        data-mst="organisation-settings"
        onClick={() => {
          onClose();
          navigate(ORGANISATION_PATH);
        }}
      >
        <ListItemIcon>
          <ApartmentRounded fontSize="small" />
        </ListItemIcon>
        {orgPageName(isAdmin)}
      </MenuItem>
    </Menu>
  );
}
