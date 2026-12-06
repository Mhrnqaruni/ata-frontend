// The space items of the account menu (design §3.2): a teacher in an organisation switches between Personal and it
// here; a teacher who isn't in one gets "Create an organisation". Parent mode has neither.
// Area: organizations

import { Divider, ListItemIcon, MenuItem } from '@mui/material';
import AddBusinessOutlined from '@mui/icons-material/AddBusinessOutlined';
import SpaceChoices from './SpaceChoices';
import { useSpace } from './SpaceProvider';
import { SPACES } from './words';

/** Menu items and the divider after them, or nothing. `onCreate` opens the Create dialog; `onDone` closes the menu. */
export default function AccountSpaces({ onCreate, onDone }) {
  const shell = useSpace();
  if (!shell?.known) return null; // parent mode, or the spaces aren't read yet
  return (
    <>
      {shell.organization ? (
        <SpaceChoices onDone={onDone} />
      ) : (
        <MenuItem data-mst="create-organization" onClick={onCreate}>
          <ListItemIcon>
            <AddBusinessOutlined fontSize="small" />
          </ListItemIcon>
          {SPACES.create}
        </MenuItem>
      )}
      <Divider />
    </>
  );
}
