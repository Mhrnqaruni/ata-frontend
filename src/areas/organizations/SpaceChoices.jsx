// The "Working in" rows of the account menu (Phase 1.61, design §3.5): Personal, and the organisation when the teacher is
// in one, as radio items. The tick marks where this tab works; while a switch runs its item shows a spinner.
// Area: organizations

import { useState } from 'react';
import { Alert, CircularProgress, ListItemIcon, MenuItem } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { spaceRows } from './accountSpace';
import SpaceTile from './SpaceTile';
import { useSpace } from './SpaceProvider';
import { SPACES } from './words';
import './spaces.css';

/** Items for a Menu. `onDone` closes the menu once the switch is over, or the teacher chose where they already are. */
export default function SpaceChoices({ onDone }) {
  const { space, organization, switchSpace } = useSpace();
  const [pending, setPending] = useState(null); // the row being switched to
  const [failed, setFailed] = useState(false);
  const rows = spaceRows(organization);

  async function choose(row) {
    setFailed(false);
    setPending(row.key);
    try {
      await switchSpace(row.id);
      onDone();
    } catch {
      setFailed(true); // it couldn't be read or isn't theirs any more: stay, and say so
      setPending(null);
    }
  }

  return (
    <>
      {rows.map((row) => {
        const checked = (space.id ?? null) === row.id;
        return (
          <MenuItem
            aria-checked={checked}
            aria-label={row.name}
            className="mst-space-item"
            data-mst={`space-${row.key}`}
            disabled={pending !== null && pending !== row.key}
            key={row.key}
            onClick={() => choose(row)}
            role="menuitemradio"
            title={row.name}
          >
            <ListItemIcon>
              {pending === row.key ? (
                <CircularProgress size={18} />
              ) : (
                <SpaceTile name={row.name} organization={row.isOrganization} />
              )}
            </ListItemIcon>
            <span className="mst-space-item-name">{row.name}</span>
            {checked && pending === null ? <CheckRounded aria-hidden className="mst-space-check" /> : null}
          </MenuItem>
        );
      })}
      {failed ? (
        <Alert severity="error" sx={{ mx: 1, my: 0.5 }}>
          {SPACES.switchFailed}
        </Alert>
      ) : null}
    </>
  );
}
