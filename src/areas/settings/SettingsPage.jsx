// The teacher's Settings page (Phase 1.61 design §3.1, §3.2): the open section with its title and one sub line. Wide screens
// list the sections in the sidebar; phones show that list first, with "Back to app", then one section with "← Settings".
// Area: settings

import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { useMediaQuery } from '@mui/material';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import AccountSection from './AccountSection';
import AppearanceSection from './AppearanceSection';
import MembersSection from '../organizations/MembersSection';
import OrgSettingsSection from '../organizations/OrgSettingsSection';
import WorkSection from '../space_moves/WorkSection';
import PlanSection from './PlanSection';
import { SectionLoading } from './SectionLoading';
import { sectionLine } from './sectionLine';
import { SETTINGS_PATH, fallbackPath, sectionFor } from './sections';
import SettingsNav from './SettingsNav';
import SwitchSection from './SwitchSection';
import UsageSection from './UsageSection';
import { useBackToApp } from './useBackToApp';
import { useSettingsGroups } from './useSettingsGroups';
import { SET } from './words';
import './settings.css';

const VIEWS = {
  account: AccountSection,
  work: WorkSection,
  plan: PlanSection,
  usage: UsageSection,
  members: MembersSection,
  organisation: OrgSettingsSection,
  appearance: AppearanceSection,
  switch: SwitchSection,
};
const OWN_HEADER = ['members']; // Members' title row carries its own button, so the section draws it
const WIDE = '(min-width:900px)';

export default function SettingsPage() {
  const { section: segment } = useParams();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE, { noSsr: true });
  const back = useBackToApp();
  const { groups, visible, roleKnown, shell, plan, moves } = useSettingsGroups();
  const current = sectionFor(segment, visible);
  // A section that depends on something still being read isn't missing yet: its skeleton shows instead of a redirect.
  const waiting =
    !current &&
    Boolean(segment) &&
    (((segment === 'plan' || segment === 'usage') && plan.query.isPending) ||
      (segment === 'organisation' && !shell?.known) ||
      (segment === 'work' && (!shell?.known || moves.isLoading)) ||
      (segment === 'members' && Boolean(shell?.organization) && !roleKnown));

  if (!segment && wide) return <Navigate replace to={fallbackPath(visible, true)} />;
  if (segment && !current && !waiting) return <Navigate replace to={fallbackPath(visible, wide)} />;

  const View = current ? VIEWS[current] : null;
  const label = SET.sections[current ?? segment] ?? SET.title;
  const line = waiting ? null : sectionLine(current, { shell, me: plan.me });
  const listScreen = !wide && !segment;
  const ownHeader = OWN_HEADER.includes(current);

  return (
    <div className="mst-set" data-mst="settings-page" data-section={current ?? undefined}>
      {!wide && segment ? (
        <button className="mst-set-back" data-mst="settings-back" onClick={() => navigate(SETTINGS_PATH)} type="button">
          <ArrowBackRounded aria-hidden="true" fontSize="small" />
          {SET.title}
        </button>
      ) : null}
      {listScreen ? (
        <Link className="mst-set-back" data-mst="settings-back-to-app" to={back}>
          <ArrowBackRounded aria-hidden="true" fontSize="small" />
          {SET.backToApp}
        </Link>
      ) : null}
      {ownHeader ? null : <PageHeader subtitle={line ?? undefined} title={segment ? label : SET.title} />}
      {listScreen ? (
        <SettingsNav groups={groups} />
      ) : ownHeader ? (
        <View />
      ) : (
        <div className="mst-set-main">{waiting ? <SectionLoading /> : View ? <View /> : null}</div>
      )}
    </div>
  );
}
