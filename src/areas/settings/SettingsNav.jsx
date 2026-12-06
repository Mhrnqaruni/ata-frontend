// The list of Settings sections (design §3.2): plain rows with an icon and a word, the current one tinted, beside the
// section on wide screens; on phones the same rows fill the width, each with a chevron, as the page's first screen.
// Area: settings

import { Link } from 'react-router-dom';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ContrastOutlined from '@mui/icons-material/ContrastOutlined';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import DataUsageOutlined from '@mui/icons-material/DataUsageOutlined';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import { sectionPath } from './sections';
import { SET } from './words';
import './settings.css';

const ICONS = {
  account: PersonOutlineRounded,
  plan: CreditCardOutlined,
  usage: DataUsageOutlined,
  organisation: ApartmentOutlined,
  appearance: ContrastOutlined,
};

/** `sections` are the visible ids; `current` is the open one (or null); `variant` is 'side' or 'list' (phones). */
export default function SettingsNav({ sections, current, variant }) {
  const list = variant === 'list';
  return (
    <nav
      aria-label={SET.navLabel}
      className={list ? 'mst-set-nav mst-set-list mst-g1 mst-rim' : 'mst-set-nav'}
      data-mst="settings-nav"
    >
      {sections.map((id) => {
        const Icon = ICONS[id];
        return (
          <Link
            aria-current={current === id ? 'page' : undefined}
            className="mst-set-item"
            data-mst={`settings-${id}`}
            key={id}
            to={sectionPath(id)}
          >
            <Icon aria-hidden="true" className="mst-set-icon" />
            <span className="mst-set-label">{SET.sections[id]}</span>
            {list ? <ChevronRightRounded aria-hidden="true" className="mst-set-chevron" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
