// Settings → Usage (Phase 1.53, design §3.5 with design §0): this month's meters, a Today row for each daily limit, and the
// history. The numbers come from the same plan read as the limits, so a refusal and this page always agree.
// Area: settings

import { Link as RouterLink } from 'react-router-dom';
import { Link, Skeleton } from '@mui/material';
import { useSpace } from '../organizations/SpaceProvider';
import { contactHref } from './contact';
import { usageRows } from './meters';
import { usePlanMe, useUsage } from './queries';
import { LoadError, SectionLoading } from './SectionLoading';
import UsageHistory from './UsageHistory';
import UsageMeter from './UsageMeter';
import { USAGE } from './usageWords';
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

export default function UsageSection() {
  const shell = useSpace();
  const { me, query } = usePlanMe();
  const usage = useUsage();
  if (!me) return query.error ? <LoadError query={query} words={USAGE.planLoadFailed} /> : <SectionLoading />;

  const contact = contactHref(me.contact);
  const admin = shell?.space?.id && shell.organization?.role === 'admin';
  const rows = usageRows(me);
  return (
    <div className="mst-set-stack" data-mst="settings-usage">
      {rows.month.length ? <MeterCard contact={contact} rows={rows.month} title={USAGE.thisMonth} /> : null}
      {rows.today.length ? <MeterCard contact={contact} rows={rows.today} title={USAGE.today} /> : null}
      <section className="mst-g1 mst-rim mst-usage-card" data-mst="usage-history-card">
        {usage.data ? (
          <UsageHistory usage={usage.data} />
        ) : usage.error ? (
          <LoadError query={usage} words={USAGE.loadFailed} />
        ) : (
          <div aria-busy="true" className="mst-set-loading">
            <Skeleton height={32} />
            <Skeleton height={96} />
          </div>
        )}
      </section>
      {admin ? (
        <Link component={RouterLink} data-mst="see-teachers-usage" to="/organisation">
          {USAGE.seeTeachers}
        </Link>
      ) : null}
    </div>
  );
}
