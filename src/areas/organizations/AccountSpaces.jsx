// The space items of the account menu (Phase 1.61, design §3.5): a "Working in" subheader and the choices, Personal and
// the organisation, or Personal and "Create an organisation". Parent mode has none of it.
// Area: organizations

import { Divider, ListItemIcon, ListSubheader, MenuItem } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import SpaceChoices from './SpaceChoices';
import { useSpace } from './SpaceProvider';
import { SPACES } from './words';

/** Menu items and the divider after them, or nothing. `onCreate` opens the Create dialog; `onDone` closes the menu. */
export default function AccountSpaces({ onCreate, onDone }) {
  const shell = useSpace();
  if (!shell?.known) return null; // parent mode, or the spaces aren't read yet
  return (
    <>
      <ListSubheader className="mst-account-sub" disableSticky>
        {SPACES.workingIn}
      </ListSubheader>
      <SpaceChoices onDone={onDone} />
      {shell.organization ? null : (
        <MenuItem data-mst="create-organization" onClick={onCreate}>
          <ListItemIcon>
            <AddRounded fontSize="small" />
          </ListItemIcon>
          {SPACES.create}
        </MenuItem>
      )}
      <Divider />
    </>
  );
}
