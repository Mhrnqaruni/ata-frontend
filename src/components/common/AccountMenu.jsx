// The signed-in user's account menu: switch teacher or parent mode, switch space or create an organisation, light or
// dark theme, open settings (the Settings page for a teacher, the small window in parent mode), sign out.
// Area: identity

import AccountSettings from './AccountSettings';
import AccountSpaces from '../../areas/organizations/AccountSpaces';
import CreateOrganizationDialog from '../../areas/organizations/CreateOrganizationDialog';
import { SET } from '../../areas/settings/words';
import { SETTINGS_PATH } from '../../areas/settings/sections';
import { usePlanLine } from '../../areas/settings/usePlanLine';
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListSubheader,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { useAuth } from '../../hooks/useAuth';
import { useThemeMode } from '../../hooks/useThemeMode';
import ModeSwitch from './ModeSwitch';
import { inParentSpace } from './useModeSwitch';
import './AccountMenu.css';

/**
 * The same adult menu is used by both workspaces; modes never change identity.
 * `renderButton(props)` draws a workspace's own trigger with the menu's props (parent mode's "Your account").
 */
export default function AccountMenu({ compact = false, renderButton }) {
  const { user, logout } = useAuth();
  const { mode, toggleThemeMode } = useThemeMode();
  const navigate = useNavigate();
  const planLine = usePlanLine(); // after launch, in a teacher's space only; null otherwise
  // The parent space keeps today's small window; a teacher's Settings is a page (Phase 1.53, design §3.1, SOT-21.7).
  const parentSpace = inParentSpace(useLocation().pathname);
  const [settings, setSettings] = useState(false);
  const [creating, setCreating] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const name = user?.fullName || user?.full_name || user?.email || 'Your account';
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const open = (e) => setAnchor(e.currentTarget);
  return (
    <>
      {renderButton ? (
        renderButton({ 'aria-haspopup': 'menu', 'aria-expanded': !!anchor, onClick: open, 'data-mst': 'account-menu' })
      ) : compact ? (
        <IconButton
          aria-label={`Account: ${name}`}
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onClick={open}
          className="mst-account-btn"
          data-mst="account-menu"
        >
          <Avatar
            sx={{
              width: 32,
              height: 32,
              bgcolor: 'var(--f-accent, var(--mst-accent-solid))',
              color: '#fff',
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            {initial}
          </Avatar>
        </IconButton>
      ) : (
        <Button
          aria-label={`Account: ${name}`}
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onClick={open}
          endIcon={<ExpandMoreRounded />}
          sx={{ minHeight: 44, gap: 1, maxWidth: 220, color: 'text.primary' }}
          className="mst-account-btn"
          data-mst="account-menu"
        >
          <Avatar
            sx={{
              width: 30,
              height: 30,
              bgcolor: 'var(--f-accent, var(--mst-accent-solid))',
              color: '#fff',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {initial}
          </Avatar>
          <Typography noWrap sx={{ fontSize: 14, fontWeight: 500 }}>
            {name.split(' ')[0]}
          </Typography>
        </Button>
      )}
      <Menu
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        className="mst-account-menu"
        data-mst="account"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <div className="mst-account-who" aria-hidden>
          <Avatar
            sx={{
              width: 36,
              height: 36,
              bgcolor: 'var(--f-accent, var(--mst-accent-solid))',
              color: '#fff',
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            {initial}
          </Avatar>
          <span>
            <span className="mst-account-name">{name}</span>
            {user?.email && user.email !== name && <span className="mst-account-mail">{user.email}</span>}
            {planLine && (
              <span className="mst-account-plan" data-mst="plan-line">
                {planLine}
              </span>
            )}
          </span>
        </div>
        <Divider />
        <ModeSwitch onSelected={() => setAnchor(null)} />
        <Divider />
        {/* Teacher mode only: Personal and the organisation, or Create an organisation (parent mode has neither). */}
        <AccountSpaces
          onCreate={() => {
            setAnchor(null);
            setCreating(true);
          }}
          onDone={() => setAnchor(null)}
        />
        <ListSubheader disableSticky className="mst-account-sub">
          Appearance
        </ListSubheader>
        {['light', 'dark'].map((value) => {
          const Icon = value === 'light' ? LightModeOutlined : DarkModeOutlined;
          return (
            <MenuItem
              key={value}
              data-mst={`theme-${value}`}
              role="menuitemradio"
              aria-checked={mode === value}
              onClick={() => {
                if (mode !== value) toggleThemeMode();
                setAnchor(null);
              }}
            >
              <ListItemIcon>
                <Icon fontSize="small" />
              </ListItemIcon>
              {value === 'light' ? 'Light' : 'Dark'}
              {mode === value && <CheckRounded fontSize="small" className="mst-account-check" aria-hidden />}
            </MenuItem>
          );
        })}
        <Divider />
        <MenuItem
          data-mst="settings"
          onClick={() => {
            setAnchor(null);
            if (parentSpace) setSettings(true);
            else navigate(SETTINGS_PATH);
          }}
        >
          {parentSpace ? (
            SET.parentMenu
          ) : (
            <>
              <ListItemIcon>
                <SettingsOutlined fontSize="small" />
              </ListItemIcon>
              {SET.menu}
            </>
          )}
        </MenuItem>
        <MenuItem
          data-mst="sign-out"
          onClick={() => {
            setAnchor(null);
            logout();
          }}
        >
          <ListItemIcon>
            <LogoutRounded fontSize="small" />
          </ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>
      {settings && <AccountSettings open onClose={() => setSettings(false)} />}
      {creating && <CreateOrganizationDialog onClose={() => setCreating(false)} />}
    </>
  );
}
