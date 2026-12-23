// System health (/owner/health, Phase 1.69, design.md §3.2): is every part of MySmartTeach working, what's wrong and
// since when, and is any work waiting too long or anything near a limit. Read from the health checker's report.
// Area: owner

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import PageHeader from '../../../components/common/PageHeader';
import { PartChip } from '../components/Chips';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { time } from '../format';
import { useOwnerHealth } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import {
  banner,
  COULDNT,
  emailed,
  historyEmpty,
  lasted,
  limitRows,
  noProblems,
  pageProblems,
  partRows,
  problemRow,
  staleLine,
  subtitle,
  waitRows,
} from './healthWords';
import './health.css';

const PAGE_SIZE = 50;

function Card({ title, className, children }) {
  return (
    <section className={`owner-card ${className}`}>
      <header className="mst-panel-head">
        <h2 className="owner-card-title">{title}</h2>
      </header>
      {children}
    </section>
  );
}

// Where the owner can do it: a page of this panel, or an AI company's billing page, in a new tab (Phase 1.70, §5.7).
function TodoLink({ link }) {
  if (!link.outside) {
    return (
      <Link className="owner-link" to={link.address}>
        {link.label}
      </Link>
    );
  }
  return (
    <a className="owner-link" href={link.address} rel="noopener noreferrer" target="_blank">
      {link.label} <OpenInNewRounded aria-hidden="true" fontSize="inherit" />
    </a>
  );
}

// Down, Warning, then Info, each oldest first, as the checker writes them; the checker's own problem is the banner.
function OpenProblems({ health }) {
  const rows = pageProblems(health).map((problem) => problemRow(problem));
  const none = noProblems(health);
  let body;
  if (rows.length) {
    body = (
      <ul className="owner-health-list">
        {rows.map((row) => (
          <li className="owner-health-problem" key={row.key}>
            <PartChip state={row.state} />
            <div className="owner-health-text">
              <p className="owner-health-line">
                <strong>{row.line}</strong>
                {row.since ? <span className="owner-health-since">{row.since}</span> : null}
              </p>
              {row.effect ? <p className="owner-health-detail">{row.effect}</p> : null}
              {row.todo ? (
                <p className="owner-health-detail">
                  <span className="owner-health-todo">What to do:</span> {row.todo}
                  {row.link ? (
                    <>
                      {' '}
                      <TodoLink link={row.link} />
                    </>
                  ) : null}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    );
  } else if (none.clear) {
    body = (
      <p className="mst-panel-empty owner-all-clear">
        <CheckCircleOutlineRounded aria-hidden="true" /> {none.text}
      </p>
    );
  } else {
    body = <p className="mst-panel-empty owner-health-quiet">{none.text}</p>;
  }
  return (
    <Card className="owner-section" title="Open problems">
      {body}
    </Card>
  );
}

// One row per part, always in the same order: name and chip, then since and one line of detail.
function Parts({ health }) {
  const rows = partRows(health);
  return (
    <Card className="owner-section" title="Parts">
      {rows.length ? (
        <ul className="owner-health-list">
          {rows.map((row) => (
            <li className="owner-health-part" data-mst="health-part" key={row.part}>
              <span className="owner-health-name">{row.part}</span>
              <PartChip state={row.state} />
              <span className="owner-health-since">{row.since}</span>
              <span className="owner-health-detail">{row.detail}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mst-panel-empty owner-health-quiet">{COULDNT}</p>
      )}
    </Card>
  );
}

// Label–value rows: a value past its alert line is in warn ink with the warning icon; one not checked is quiet. `line`:
// a stale report's "Couldn't check · last 15:06", once, under the title.
function Values({ title, line, rows, children }) {
  return (
    <Card className="owner-span-6" title={title}>
      {line ? <p className="owner-health-stale">{line}</p> : null}
      <dl className="owner-call-rows owner-health-values">
        {rows.map((row) => (
          <div data-mst={`health-${row.key}`} key={row.key}>
            <dt>{row.label}</dt>
            <dd data-over={row.over ? 'true' : undefined} data-quiet={row.quiet ? 'true' : undefined}>
              {row.over ? <WarningAmberRounded titleAccess="Past its alert line" /> : null}
              {row.value}
            </dd>
            {row.note ? <dd className="owner-health-note">{row.note}</dd> : null}
          </div>
        ))}
      </dl>
      {children}
    </Card>
  );
}

const Tone = ({ text, tone }) => (
  <span className="owner-health-tone" data-tone={tone}>
    {text}
  </span>
);

const HISTORY = [
  {
    key: 'started',
    label: 'Started (UTC)',
    className: 'owner-pin',
    render: (incident) => <span className="owner-when">{time(incident.opened_at)}</span>,
  },
  { key: 'problem', label: 'Problem', grow: true, render: (incident) => incident.line },
  { key: 'part', label: 'Part', render: (incident) => incident.part },
  { key: 'lasted', label: 'Lasted', numeric: true, render: (incident) => <Tone {...lasted(incident)} /> },
  { key: 'emailed', label: 'Emailed', render: (incident) => <Tone {...emailed(incident)} /> },
];

// The last 30 days' incidents, newest first, one row per incident (a server restart is one), paged here. The wrapper
// lines the table up with the cards above, on this page only.
function History({ incidents, empty }) {
  const [page, setPage] = useState(1);
  const shown = Math.min(page, Math.max(1, Math.ceil(incidents.length / PAGE_SIZE)));
  return (
    <div className="owner-health-history">
      <OwnerTable
        columns={HISTORY}
        empty={empty}
        label="Last 30 days"
        onPage={setPage}
        page={{ page: shown, pageSize: PAGE_SIZE, total: incidents.length }}
        rowKey={(incident) => incident.id}
        rows={incidents.slice((shown - 1) * PAGE_SIZE, shown * PAGE_SIZE)}
        toolbar={<h2 className="owner-card-title">Last 30 days</h2>}
      />
    </div>
  );
}

export default function HealthPage() {
  usePageTitle('System health');
  const { data, error, isLoading, refetch } = useOwnerHealth();
  const header = <PageHeader subtitle={subtitle(data)} title="System health" />;
  if (isLoading || error) {
    return (
      <>
        {header}
        {error ? <LoadError error={error} retry={refetch} /> : <Loading />}
      </>
    );
  }
  const warning = banner(data);
  const stale = staleLine(data);
  return (
    <>
      {header}
      {warning ? (
        <Alert className="owner-problem-alert" data-mst="health-banner" severity="warning">
          {warning}
        </Alert>
      ) : null}
      <OpenProblems health={data} />
      <Parts health={data} />
      <div className="owner-grid owner-health-pair">
        <Values line={stale} rows={waitRows(data)} title="Waiting work">
          <p className="owner-health-foot">
            <Link className="mst-panel-link" to="/owner/problems">
              Failed tasks are in Needs attention <ChevronRightRounded aria-hidden="true" />
            </Link>
          </p>
        </Values>
        <Values line={stale} rows={limitRows(data)} title="Limits" />
      </div>
      <History empty={historyEmpty(data)} incidents={data.incidents || []} />
    </>
  );
}
