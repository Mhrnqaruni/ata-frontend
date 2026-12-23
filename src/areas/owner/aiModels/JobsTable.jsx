// AI models' table (Phase 1.70, design.md §3.3): the 16 jobs in their groups, with each one's model, its average cost and the
// last 30 days. It ends with the work that belongs to no job, and the total, which is the same as AI use's.
// Area: owner

import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@mui/material';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { billed, cost } from '../format';
import { averageParts, beforeWords, CAPTION, dollars, troubleWords, workParts } from './modelWords';

const Small = ({ children, tone }) => (
  <span className="owner-jobs-small" data-tone={tone}>
    {children}
  </span>
);

// A line that breaks between its parts, never inside one: "under $0.01 / an answer".
const Parts = ({ parts }) =>
  parts.map((part, n) => (
    <Fragment key={part}>
      {n ? ' ' : null}
      <span className="owner-jobs-part">{part}</span>
    </Fragment>
  ));

// "Was Claude Sonnet 5.6 / until 22 Dec · Undo", for 30 days after an owner's change.
function Before({ job, onUndo }) {
  const { parts, offered } = beforeWords(job);
  const undo =
    offered && onUndo ? (
      <Fragment key="undo">
        {parts[1]} ·{' '}
        <button aria-label={`Undo: ${job.label}`} className="owner-link owner-jobs-undo" onClick={onUndo} type="button">
          Undo
        </button>
      </Fragment>
    ) : (
      parts[1]
    );
  return (
    <Small>
      <span className="owner-jobs-part">{parts[0]}</span> <span className="owner-jobs-part">{undo}</span>
    </Small>
  );
}

// The chosen model and, under it, who stands in: in grey, unless that one does the job now.
function Model({ job, onUndo }) {
  const { main, fallback, for_now: forNow, gemini_only: only, choices } = job;
  const trouble = troubleWords(job);
  return (
    <>
      <span data-away={forNow ? 'true' : undefined}>{main.label}</span>
      {only ? <Small>{only.why}</Small> : null}
      {only ? <Small>Fallback: {only.fallback}</Small> : null}
      {!only && !choices.length ? <Small>Claude can&apos;t do this job yet</Small> : null}
      {forNow ? <Small tone="now">For now: {forNow.label}</Small> : null}
      {fallback && !forNow ? <Small>Fallback: {fallback.label}</Small> : null}
      {trouble ? (
        <Small tone="warn">
          <WarningAmberRounded aria-hidden="true" />
          {trouble}
        </Small>
      ) : null}
      {job.before ? <Before job={job} onUndo={onUndo} /> : null}
    </>
  );
}

function JobRow({ job, onChange, onUndo }) {
  const average = averageParts(job);
  const work = workParts(job);
  const spent = dollars(job.last_30_days.cost_usd);
  return (
    <tr>
      <th scope="row">
        <span className="owner-jobs-name">{job.label}</span>
        <Small>{job.about}</Small>
      </th>
      <td>
        <Model job={job} onUndo={onUndo} />
      </td>
      <td>
        {onChange ? (
          <Button aria-label={`Change model: ${job.label}`} onClick={onChange} size="small">
            Change
          </Button>
        ) : null}
      </td>
      <td className="owner-jobs-number">
        {average.length ? <Parts parts={average} /> : <span className="owner-jobs-none">Not known yet</span>}
        {job.average?.source === 'try_out' ? <Small>when we tried it</Small> : null}
      </td>
      <td className="owner-jobs-number">
        {work.length ? (
          <Link
            aria-label={`${job.label}: ${spent}, ${work.join(' ')}`}
            className="owner-jobs-link"
            to={`/owner/ai?job=${encodeURIComponent(job.job)}`}
          >
            {spent}
            <Small>
              <Parts parts={work} />
            </Small>
          </Link>
        ) : (
          <>
            {spent}
            <Small>None yet</Small>
          </>
        )}
      </td>
    </tr>
  );
}

const Rest = ({ name, about, value }) => (
  <tr>
    <th colSpan={4} scope="row">
      {name}
      <Small>{about}</Small>
    </th>
    <td className="owner-jobs-number">{dollars(value)}</td>
  </tr>
);

// `onChange` is missing while Claude isn't set up on this server: a change could only be refused.
export default function JobsTable({ data, onChange }) {
  const { groups, own_checks: checks, older_records: older, total } = data;
  const open = (job, undo) => (onChange && job.choices.length ? () => onChange(job, undo) : undefined);
  return (
    <section className="owner-card" data-mst="ai-jobs">
      <header className="owner-jobs-head">
        <h2 className="owner-card-title">Jobs</h2>
        <p>{CAPTION}</p>
      </header>
      <div className="owner-jobs-scroll">
        <table className="owner-jobs">
          <colgroup>
            <col className="owner-jobs-col-job" />
            <col className="owner-jobs-col-model" />
            <col className="owner-jobs-col-change" />
            <col className="owner-jobs-col-average" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Job</th>
              <th scope="col">Model</th>
              <td />
              <th className="owner-jobs-number" scope="col">
                Average cost
              </th>
              <th className="owner-jobs-number" scope="col">
                Last 30 days
              </th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.key}>
              <tr className="owner-jobs-group">
                <th colSpan={5} scope="rowgroup">
                  {group.label}
                </th>
              </tr>
              {group.jobs.map((job) => (
                <JobRow job={job} key={job.job} onChange={open(job, false)} onUndo={open(job, true)} />
              ))}
            </tbody>
          ))}
          <tfoot>
            {checks ? (
              <Rest about="Tiny questions that test each AI" name="MST's own checks" value={checks.cost_usd} />
            ) : null}
            {older ? <Rest about="From before jobs were recorded" name="Older records" value={older.cost_usd} /> : null}
            <tr className="owner-jobs-total">
              <th colSpan={4} scope="row">
                Total
              </th>
              <td className="owner-jobs-number">
                {cost(total.cost_usd)}
                {billed(total) ? <Small>{billed(total)}</Small> : null}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
