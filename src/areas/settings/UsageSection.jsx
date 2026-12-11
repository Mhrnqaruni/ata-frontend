// Settings → Usage (Phase 1.53, design §3.5 with design §0): this month's meters, a Today row for each daily limit, and the
// history. With credits on (Phase 1.61, design §3.4) it is "Your credits", "What things cost" and "Where your credits went".
// Area: settings

import { Link as RouterLink } from 'react-router-dom';
import { Link, Skeleton } from '@mui/material';
import { useSpace } from '../organizations/SpaceProvider';
import { contactHref } from './contact';
import { CREDITS } from './creditWords';
import CreditCosts from './CreditCosts';
import { creditMeter, usageRows } from './meters';
import { usePlanMe, useUsage } from './queries';
import { LoadError, SectionLoading } from './SectionLoading';
import UsageHistory, { CreditHistory } from './UsageHistory';
import UsageMeter, { CreditsCard } from './UsageMeter';
import { USAGE } from './usageWords';
import './credits.css';
import './usage.css';

function MeterCard({ title, rows, contact }) {
  return (
    <section className="mst-g1 mst-rim mst-usage-card" data-mst={`usage-${title === USAGE.today ? 'today' : 'month'}`}>
      <h3 className="mst-card-title">{title}</h3>
      {rows.map((row) => (
        <UsageMeter contact={contact} key={row.key} row={row} />
      ))}
    </section>
  );
}

// The history's card, with its loading and error states; `children` draws the answer.
function HistoryCard({ usage, className = '', children }) {
  return (
    <section className={`mst-g1 mst-rim mst-usage-card ${className}`} data-mst="usage-history-card">
      {usage.data ? (
        children(usage.data)
      ) : usage.error ? (
        <LoadError query={usage} words={USAGE.loadFailed} />
      ) : (
        <div aria-busy="true" className="mst-set-loading">
          <Skeleton height={32} />
          <Skeleton height={96} />
        </div>
      )}
    </section>
  );
}

export default function UsageSection() {
  const shell = useSpace();
  const { me, query } = usePlanMe();
  const usage = useUsage();
  if (!me) return query.error ? <LoadError query={query} words={USAGE.planLoadFailed} /> : <SectionLoading />;

  const contact = contactHref(me.contact);
  const organisation = Boolean(shell?.space?.id);
  const admin = organisation && shell.organization?.role === 'admin';
  const meter = creditMeter(me, { organisation, admin, orgName: shell?.organization?.name ?? '' });
  if (meter) {
    return (
      <div className="mst-set-stack mst-credits-page" data-mst="settings-usage">
        <CreditsCard contact={contact} meter={meter} />
        <CreditCosts me={me} />
        <HistoryCard className="mst-credits-went" usage={usage}>
          {(data) => <CreditHistory limit={meter.limit} usage={data} />}
        </HistoryCard>
        {admin ? (
          <Link
            className="mst-credits-link"
            component={RouterLink}
            data-mst="see-teachers-usage"
            to="/settings/members"
          >
            {CREDITS.seeMembers}
          </Link>
        ) : null}
      </div>
    );
  }

  const rows = usageRows(me);
  return (
    <div className="mst-set-stack" data-mst="settings-usage">
      {rows.month.length ? <MeterCard contact={contact} rows={rows.month} title={USAGE.thisMonth} /> : null}
      {rows.today.length ? <MeterCard contact={contact} rows={rows.today} title={USAGE.today} /> : null}
      <HistoryCard usage={usage}>{(data) => <UsageHistory usage={data} />}</HistoryCard>
      {admin ? (
        <Link component={RouterLink} data-mst="see-teachers-usage" to="/organisation">
          {USAGE.seeTeachers}
        </Link>
      ) : null}
    </div>
  );
}
