// The space switcher (design §3.1): where the teacher is working, and one tap to change it. A header-like row at the
// top of the open sidebar, a tile button when the sidebar is collapsed, and a button in the phone's top bar.
// Area: organizations

import { useState } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import SpaceMenu from './SpaceMenu';
import SpaceTile from './SpaceTile';
import { useSpace } from './SpaceProvider';
import { SPACES } from './words';
import './spaces.css';

/** `variant`: 'row' (the open sidebar), 'icon' (the collapsed sidebar) or 'top' (the phone's top bar). */
export default function SpaceSwitcher({ variant = 'row' }) {
  const shell = useSpace();
  const [anchor, setAnchor] = useState(null);
  const { space, organization } = shell || {};
  if (!organization) return null; // not in an organisation, or in parent mode: today's sidebar and top bar
  const inOrganization = Boolean(space.id);
  const name = inOrganization ? space.name : SPACES.personal;
  const common = {
    'aria-expanded': Boolean(anchor),
    'aria-haspopup': 'menu',
    'aria-label': SPACES.workingIn(name),
    'data-mst': 'space-switcher',
    'data-org': inOrganization,
    onClick: (event) => setAnchor(event.currentTarget),
  };
  const menu = <SpaceMenu anchor={anchor} onClose={() => setAnchor(null)} />;
  if (variant === 'icon') {
    return (
      <>
        <Tooltip placement="right" title={name}>
          <IconButton {...common} className="mst-space-icon">
            <SpaceTile name={name} organization={inOrganization} />
          </IconButton>
        </Tooltip>
        {menu}
      </>
    );
  }
  return (
    <>
      <button {...common} className={variant === 'top' ? 'mst-space-top' : 'mst-space-row'} type="button">
        <SpaceTile name={name} organization={inOrganization} />
        <span className="mst-space-name" title={name}>
          {name}
        </span>
        <ExpandMoreRounded aria-hidden="true" className="mst-space-chev" />
      </button>
      {menu}
    </>
  );
}
