// The Settings sidebar (Phase 1.61, design §3.1, SOT-3): it takes the main menu's place on wide screens while the teacher
// is in Settings. "Back to app" first, then the sections in groups labelled by the space; a rail of icons when collapsed.
// Area: settings

import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Tooltip } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { SECTION_ICONS } from './SettingsNav';
import { sectionFor, sectionPath } from './sections';
import { useBackToApp } from './useBackToApp';
import { useSettingsGroups } from './useSettingsGroups';
import { SET } from './words';

/** One row: the main menu's item, as a link. When the rail is collapsed it is an icon with its name in a tooltip. */
function Row({ collapsed, current, data, icon: Icon, text, to }) {
  const link = (
    <Link
      aria-current={current ? 'page' : undefined}
      aria-label={collapsed ? text : undefined}
      className="mst-side-item"
      data-mst={data}
      to={to}
    >
      <Icon aria-hidden="true" className="mst-side-icon" />
      <span className="mst-side-text">{text}</span>
    </Link>
  );
  return collapsed ? (
    <Tooltip placement="right" title={text}>
      {link}
    </Tooltip>
  ) : (
    link
  );
}

export default function SettingsSidebar({ collapsed }) {
  const { pathname } = useLocation();
  const back = useBackToApp();
  const { groups, visible } = useSettingsGroups();
  const current = sectionFor(pathname.split('/')[2], visible);
  const listRef = useRef(null);
  const [indicator, setIndicator] = useState(null);

  // The gradient pill follows the open section, as it follows the main menu's open item.
  useLayoutEffect(() => {
    const active = listRef.current?.querySelector('[aria-current="page"]');
    setIndicator(active ? active.offsetTop + active.offsetHeight / 2 - 10 : null);
  }, [pathname, collapsed, groups]);

  return (
    <nav aria-label={SET.sideLabel} className="mst-side-nav" data-mst="settings-nav" ref={listRef}>
      {indicator !== null ? (
        <span aria-hidden="true" className="mst-side-indicator" style={{ transform: `translateY(${indicator}px)` }} />
      ) : null}
      <div className="mst-side-group">
        <Row
          collapsed={collapsed}
          current={false}
          data="settings-back-to-app"
          icon={ArrowBackRounded}
          text={SET.backToApp}
          to={back}
        />
      </div>
      {groups.map((group) => (
        <div className="mst-side-group" key={group.key}>
          {collapsed ? (
            <span aria-hidden="true" className="mst-side-rule" />
          ) : (
            <Tooltip placement="right" title={group.label}>
              <div className="mst-side-label mst-set-group-label">{group.label}</div>
            </Tooltip>
          )}
          {group.ids.map((id) => (
            <Row
              collapsed={collapsed}
              current={current === id}
              data={`settings-${id}`}
              icon={SECTION_ICONS[id]}
              key={id}
              text={SET.sections[id]}
              to={sectionPath(id)}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}
