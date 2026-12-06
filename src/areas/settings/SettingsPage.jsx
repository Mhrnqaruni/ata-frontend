// The teacher's Settings page (Phase 1.53 design §3.2): a list of sections beside the section on wide screens, and on
// phones the list first and then one section with a way back. Plan and billing and Usage show only after launch.
// Area: settings

import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { useMediaQuery } from '@mui/material';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import { useSpace } from '../organizations/SpaceProvider';
import AccountSection from './AccountSection';
import AppearanceSection from './AppearanceSection';
import { usageHeader } from './meters';
import OrganisationSection from './OrganisationSection';
import PlanSection from './PlanSection';
import { usePlanMe } from './queries';
import { SectionLoading } from './SectionLoading';
import { SETTINGS_PATH, sectionFor, sectionPath, visibleSections } from './sections';
import SettingsNav from './SettingsNav';
import UsageSection from './UsageSection';
import { SET } from './words';
import './settings.css';

const VIEWS = {
  account: AccountSection,
  plan: PlanSection,
  usage: UsageSection,
  organisation: OrganisationSection,
  appearance: AppearanceSection,
};
const WIDE = '(min-width:900px)';

// Under the section's title: for a teacher in an organisation, which space Plan and billing and Usage are about; and
// under Usage, the plan and when its allowances reset.
function subLines(id, shell, me) {
  const organization = shell?.organization;
  const lines = [];
  if (organization && (id === 'plan' || id === 'usage')) {
    lines.push(shell.space?.id === organization.id ? SET.forOrg(organization.name) : SET.forPersonal);
  }
  if (id === 'usage' && me) lines.push(usageHeader(me, { organisation: Boolean(shell?.space?.id) }));
  return lines;
}

export default function SettingsPage() {
  const { section: segment } = useParams();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE, { noSsr: true });
  const shell = useSpace();
  const { me, launched, query } = usePlanMe();
  const sections = visibleSections({ launched, inOrganisation: Boolean(shell?.organization) });
  const current = sectionFor(segment, sections);
  // A section that depends on something still being read isn't missing yet: its skeleton shows instead of a redirect.
  const waiting =
    !current &&
    Boolean(segment) &&
    (((segment === 'plan' || segment === 'usage') && query.isPending) || (segment === 'organisation' && !shell?.known));

  if (!segment && wide) return <Navigate replace to={sectionPath('account')} />;
  if (segment && !current && !waiting) return <Navigate replace to={wide ? sectionPath('account') : SETTINGS_PATH} />;

  const View = current ? VIEWS[current] : null;
  const label = SET.sections[current ?? segment] ?? SET.title;
  const lines = subLines(current, shell, me);
  const content = waiting ? (
    <SectionLoading />
  ) : (
    <>
      {wide || lines.length ? (
        <div className="mst-set-head">
          {wide ? <h2 className="mst-card-title">{label}</h2> : null}
          {lines.map((line) => (
            <p className="mst-card-sub" key={line}>
              {line}
            </p>
          ))}
        </div>
      ) : null}
      {View ? <View /> : null}
    </>
  );

  return (
    <div className="mst-set" data-mst="settings-page">
      {!wide && segment ? (
        <button className="mst-set-back" data-mst="settings-back" onClick={() => navigate(SETTINGS_PATH)} type="button">
          <ArrowBackRounded aria-hidden="true" fontSize="small" />
          {SET.title}
        </button>
      ) : null}
      <PageHeader title={!wide && segment ? label : SET.title} />
      {wide ? (
        <div className="mst-set-cols">
          <SettingsNav current={current} sections={sections} variant="side" />
          <div className="mst-set-main">{content}</div>
        </div>
      ) : segment ? (
        <div className="mst-set-main">{content}</div>
      ) : (
        <SettingsNav current={null} sections={sections} variant="list" />
      )}
    </div>
  );
}
