// The phone's Settings list (design §3.2): one card of rows for each group, under the group's label, each row with its
// icon, name and a chevron. On wide screens the sidebar is the list, so this draws the phone screen only.
// Area: settings

import { Link } from 'react-router-dom';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ContrastOutlined from '@mui/icons-material/ContrastOutlined';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import DataUsageOutlined from '@mui/icons-material/DataUsageOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import WorkOutline from '@mui/icons-material/WorkOutline';
import { sectionPath } from './sections';
import { SET } from './words';
import './settings.css';

/** Each section's icon, for the phone list and the sidebar. */
export const SECTION_ICONS = {
  account: PersonOutlineRounded,
  work: WorkOutline,
  plan: CreditCardOutlined,
  usage: DataUsageOutlined,
  members: GroupsOutlined,
  organisation: ApartmentOutlined,
  appearance: ContrastOutlined,
  switch: SwapHorizRounded,
};

/** `groups` are the visible groups (see sections.js), each `{ key, label, ids }`. */
export default function SettingsNav({ groups }) {
  return (
    <nav aria-label={SET.navLabel} className="mst-set-nav" data-mst="settings-nav">
      {groups.map((group) => (
        <section className="mst-set-group" key={group.key}>
          <h2 className="mst-side-label mst-set-group-label" title={group.label}>
            {group.label}
          </h2>
          <div className="mst-set-list mst-g1 mst-rim">
            {group.ids.map((id) => {
              const Icon = SECTION_ICONS[id];
              return (
                <Link className="mst-set-item" data-mst={`settings-${id}`} key={id} to={sectionPath(id)}>
                  <Icon aria-hidden="true" className="mst-set-icon" />
                  <span className="mst-set-label">{SET.sections[id]}</span>
                  <ChevronRightRounded aria-hidden="true" className="mst-set-chevron" />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </nav>
  );
}
