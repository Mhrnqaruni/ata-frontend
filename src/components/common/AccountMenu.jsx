// The signed-in user's account menu: switch space or create an organisation, light or dark theme, open settings (the
// Settings page for a teacher, the small window in parent mode), switch teacher or parent mode, sign out.
// Area: identity

import AccountSettings from './AccountSettings';
import { accountSpace } from '../../areas/organizations/accountSpace';
import AccountSpaces from '../../areas/organizations/AccountSpaces';
import CreateOrganizationDialog from '../../areas/organizations/CreateOrganizationDialog';
import SpaceBadge from '../../areas/organizations/SpaceBadge';
import { useSpace } from '../../areas/organizations/SpaceProvider';
import { SET } from '../../areas/settings/words';
import { SETTINGS_PATH } from '../../areas/settings/sections';
import { PLANS } from '../../areas/settings/plans/plansWords';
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
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import { useAuth } from '../../hooks/useAuth';
import { useThemeMode } from '../../hooks/useThemeMode';
import ModeSwitch from './ModeSwitch';
import { inParentSpace } from './useModeSwitch';
import './AccountMenu.css';

// The menu opens on its first row (a space, or Light in parent mode), so the arrows, Home and End move from there. MUI's own
// first-item focus would pick the who block at the top, which isn't an item (Phase 1.61, QA P2-B1).
const focusFirstRow = (paper) => paper.querySelector('[role^="menuitem"]')?.focus();

/** The account avatar: the initial on the accent circle, with the school's monogram badge in an organisation. */
function AccountAvatar({ badge, fontSize, initial, size }) {
  return (
    <span className="mst-account-avatar">
      <Avatar
        sx={{
          width: size,
          height: size,
          bgcolor: 'var(--f-accent, var(--mst-accent-solid))',
          color: '#fff',
          fontSize,
          fontWeight: 600,
        }}
      >
        {initial}
      </Avatar>
      {badge ? <SpaceBadge name={badge} /> : null}
    </span>
  );
}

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
  // In the teacher shell the button names the space under the name, and an organisation's monogram badges the avatar
  // (Phase 1.61, design §3.5). Parent mode has no space, so its button stays as it was.
  const shell = useSpace();
  const space = accountSpace(shell, name);
  return (
    <>
      {renderButton ? (
        renderButton({ 'aria-haspopup': 'menu', 'aria-expanded': !!anchor, onClick: open, 'data-mst': 'account-menu' })
      ) : compact ? (
        <IconButton
          aria-label={space.label}
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onClick={open}
          className="mst-account-btn"
          data-mst="account-menu"
        >
          <AccountAvatar badge={space.badge} fontSize={15} initial={initial} size={32} />
        </IconButton>
      ) : (
        <Button
          aria-label={space.label}
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onClick={open}
          endIcon={<ExpandMoreRounded />}
          sx={{
            minHeight: 44,
            px: 1,
            gap: 1.5,
            maxWidth: 220,
            color: 'text.primary',
            '& .MuiButton-endIcon': { ml: 0 },
          }}
          className="mst-account-btn"
          data-mst="account-menu"
        >
          <AccountAvatar badge={space.badge} fontSize={14} initial={initial} size={30} />
          {space.line ? (
            <span className="mst-account-btn-text">
              <span className="mst-account-btn-name">{name}</span>
              <span className="mst-account-btn-space" data-mst="account-space">
                {space.line}
              </span>
            </span>
          ) : (
            <Typography noWrap sx={{ fontSize: 14, fontWeight: 500 }}>
              {name.split(' ')[0]}
            </Typography>
          )}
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
        variant="menu"
        disableAutoFocusItem
        TransitionProps={{ onEntered: focusFirstRow }}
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
        {/* Teacher mode only: "Working in" with Personal and the organisation, or Create an organisation (parent mode has neither). */}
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
        {/* Plans, just above Settings, in the teacher app (Phase 1.67, design §3.5): the menu already names the plan. */}
        {!parentSpace && (
          <MenuItem
            data-mst="plans"
            onClick={() => {
              setAnchor(null);
              navigate('/plans');
            }}
          >
            <ListItemIcon>
              <WorkspacePremiumOutlined fontSize="small" />
            </ListItemIcon>
            {PLANS.title}
          </MenuItem>
        )}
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
        {/* Parent mode sits next to Settings, below the space rows (design §3.5). */}
        <ModeSwitch onSelected={() => setAnchor(null)} />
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
