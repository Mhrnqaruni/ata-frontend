// The account menu item that switches between teacher and parent mode, and remembers the last page in each.
// Area: identity

import React from 'react';
import { Alert, CircularProgress, ListItemIcon, MenuItem } from '@mui/material';
import FamilyRestroomRounded from '@mui/icons-material/FamilyRestroomRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import useModeSwitch from './useModeSwitch';

/** Mode selection never mutates the original role or grants school membership. */
export default function ModeSwitch({ onSelected }) {
  const { user } = useAuth();
  const { select, pending, error, parent } = useModeSwitch({ onSelected });
  // In the parent space, only accounts that teach get the way back to classes.
  if (parent && !hasMode(user, 'teacher')) return null;
  const Icon = parent ? SchoolRounded : FamilyRestroomRounded;
  return (
    <>
      <MenuItem
        disabled={pending}
        onClick={() => select(parent ? 'teacher' : 'parent')}
        className="mst-mode-item"
        data-mst={parent ? 'teacher-mode' : 'parent-mode'}
      >
        <ListItemIcon>{pending ? <CircularProgress size={18} /> : <Icon fontSize="small" />}</ListItemIcon>
        <span className="mst-mode-text">
          <span className="mst-mode-title">{parent ? 'Teacher mode' : 'Parent mode'}</span>
          <span className="mst-mode-hint">{parent ? 'Back to your classes' : 'Help your own child at home'}</span>
        </span>
      </MenuItem>
      {error && (
        <Alert severity="error" sx={{ mx: 1, my: 0.5 }}>
          {error}
        </Alert>
      )}
    </>
  );
}
