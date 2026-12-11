// The teacher navigation: a floating sidebar (Home, Teaching) that collapses to icons, or a drawer on phones.
// It highlights the current page, prefetches its data on hover and holds the account menu at the bottom.
// Area: platform

// The primary navigation: a floating glass panel over the page's colour. Groups: Home · Teaching.
// The active item carries a small gradient pill at the panel's edge that slides between items.
// Collapsible to icons on desktop; a temporary drawer below 900px.

import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Drawer, Divider, IconButton, ListItemIcon, Menu, MenuItem, Tooltip } from '@mui/material';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import AccountMenu from './AccountMenu';
import { NAV_GROUPS, isActivePath } from './navGroups';
import { inSettings } from '../../areas/settings/sections';
import SettingsSidebar from '../../areas/settings/SettingsSidebar';
import { useLibraryContext } from '../../areas/shared_library/useLibraryContext';
import logo from '../../assets/mst_logo_no_bg.png';
import { useThemeMode } from '../../hooks/useThemeMode';
import { useAuth } from '../../hooks/useAuth';

import { useNavigationPrefetch } from '../../hooks/useTeacherData';

const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';

// `settingsMenu`: on the desktop panel, the Settings sections take the main menu's place while the teacher is in Settings.
// The phone drawer keeps the main menu, which is also a way out of Settings (Phase 1.61, SOT-3).
function SidebarPanel({ collapsed, onToggleCollapse, onNavigate, showCollapse, settingsMenu = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, toggleThemeMode } = useThemeMode();
  const { user, logout } = useAuth();
  const prefetch = useNavigationPrefetch();
  const { inOrganization } = useLibraryContext();
  const [menuAnchor, setMenuAnchor] = useState(null);
  const listRef = useRef(null);
  const [indicator, setIndicator] = useState(null);

  // the gradient pill follows the active item: one read per route change (or collapse, or Library coming or going)
  useLayoutEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector('[aria-current="page"]');
    setIndicator(active ? active.offsetTop + active.offsetHeight / 2 - 10 : null);
  }, [location.pathname, collapsed, inOrganization]);

  const name = user?.fullName || user?.full_name || user?.email || 'Your account';
  const familyMode = location.pathname === '/family';
  const groups = familyMode
    ? [{ label: null, items: [{ text: 'My family', icon: HomeOutlined, path: '/family' }] }]
    : NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.organizationOnly || inOrganization),
      }));
  const role = user?.role ? user.role[0].toUpperCase() + user.role.slice(1) : 'Teacher';
  const settingsOpen = settingsMenu && inSettings(location.pathname);

  return (
    <div className="mst-side" data-collapsed={collapsed ? 'true' : 'false'}>
      <div className="mst-side-top">
        {collapsed ? (
          <span aria-hidden="true" className="mst-side-star">
            <svg viewBox="0 0 24 24">
              <path
                d="M12 1.8c.6 4.9 2.6 7.6 9.4 10.2-6.8 2.6-8.8 5.3-9.4 10.2-.6-4.9-2.6-7.6-9.4-10.2C9.4 9.4 11.4 6.7 12 1.8Z"
                fill="url(#mst-ai-grad)"
              />
            </svg>
          </span>
        ) : (
          <img alt="MySmartTeach" className="mst-side-logo" src={logo} />
        )}
        {showCollapse ? (
          <Tooltip placement="right" title={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
            <IconButton
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              className="mst-side-collapse"
              data-mst="sidebar-collapse"
              onClick={onToggleCollapse}
            >
              <ChevronLeftRounded />
            </IconButton>
          </Tooltip>
        ) : null}
      </div>

      {/* data-mst names clicks in the UI log: its links log as sidebar/link:<page> */}
      {settingsOpen ? (
        <SettingsSidebar collapsed={collapsed} />
      ) : (
        <nav aria-label="Main" className="mst-side-nav" data-mst="sidebar" ref={listRef}>
          {indicator !== null ? (
            <span
              aria-hidden="true"
              className="mst-side-indicator"
              style={{ transform: `translateY(${indicator}px)` }}
            />
          ) : null}
          {groups.map((group) => (
            <div className="mst-side-group" key={group.label || 'home'}>
              {group.label ? (
                collapsed ? (
                  <span aria-hidden="true" className="mst-side-rule" />
                ) : (
                  <div className="mst-side-label">{group.label}</div>
                )
              ) : null}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(location.pathname, item);
                const button = (
                  <a
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? item.text : undefined}
                    className="mst-side-item"
                    href={item.path}
                    onPointerEnter={() => prefetch(item.path)}
                    onFocus={() => prefetch(item.path)}
                    key={item.path}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
                      event.preventDefault();
                      navigate(item.path);
                      onNavigate?.();
                    }}
                  >
                    <Icon aria-hidden="true" className="mst-side-icon" />
                    <span className="mst-side-text">{item.text}</span>
                  </a>
                );
                return collapsed ? (
                  <Tooltip key={item.path} placement="right" title={item.text}>
                    {button}
                  </Tooltip>
                ) : (
                  button
                );
              })}
            </div>
          ))}
        </nav>
      )}

      <div className="mst-side-bottom">
        <AccountMenu compact={collapsed} />
      </div>
    </div>
  );
}

const Sidebar = ({ mobileOpen, onDrawerToggle, sidebarWidth, collapsedWidth, isCollapsed, onToggleCollapse }) => (
  <Box
    aria-label="Main navigation"
    component="aside"
    sx={{ width: { md: isCollapsed ? collapsedWidth : sidebarWidth }, flexShrink: { md: 0 } }}
  >
    <Drawer
      ModalProps={{ keepMounted: true }}
      onClose={onDrawerToggle}
      open={mobileOpen}
      sx={{
        display: { xs: 'block', md: 'none' },
        '& .MuiDrawer-paper': { width: sidebarWidth + 12, boxSizing: 'border-box' },
      }}
      variant="temporary"
    >
      <SidebarPanel collapsed={false} onNavigate={onDrawerToggle} showCollapse={false} />
    </Drawer>
    <Drawer
      open
      sx={{
        display: { xs: 'none', md: 'block' },
        '& .MuiDrawer-paper': {
          width: isCollapsed ? collapsedWidth : sidebarWidth,
          boxSizing: 'border-box',
          overflow: 'visible',
        },
      }}
      variant="permanent"
    >
      <SidebarPanel collapsed={isCollapsed} onToggleCollapse={onToggleCollapse} settingsMenu showCollapse />
    </Drawer>
  </Box>
);

export default Sidebar;
