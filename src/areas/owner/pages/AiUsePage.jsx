// AI use (/owner/ai): how much AI, when, on which jobs, by which model and for whom, and every task, newest or costliest
// first (Phase 1.70, design.md §3.7). A row, a link or the address filters the whole page; costs are estimates.
// Area: owner

import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chip } from '@mui/material';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import TokenOutlined from '@mui/icons-material/TokenOutlined';
import DataUsageOutlined from '@mui/icons-material/DataUsageOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import PageHeader from '../../../components/common/PageHeader';
import { whoLine } from '../aiModels/fallbackWords';
import ChartCard from '../components/ChartCard';
import { CostNote, FallbackTag, FilledInTag, OlderTag, OutcomeChip } from '../components/Chips';
import CostNotes from '../components/CostNotes';
import DataNote from '../components/DataNote';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import RangeMenu from '../components/RangeMenu';
import StatTile from '../components/StatTile';
import WhereItGoes from '../components/WhereItGoes';
import { billed, cost, count, duration, model as modelName, time, tokens } from '../format';
import { taskLink, useAiSummary, useAiTasks, useProblems } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import useRange from '../useRange';

const SORTS = ['cost', 'tokens', 'duration'];

// Every day from the first to the last, with a zero day where nothing ran, so the chart never skips one.
function everyDay(groups, start, end) {
  const found = Object.fromEntries(groups.map((group) => [group.key, group]));
  const first = start || groups[0]?.key || end;
  const days = [];
  for (let at = Date.parse(`${first}T00:00:00Z`); at <= Date.parse(`${end}T00:00:00Z`); at += 86400000) {
    const key = new Date(at).toISOString().slice(0, 10);
    const group = found[key];
    days.push({ day: key, value: Number(group?.cost_usd || 0), tasks: group?.tasks || 0, tokens: group?.tokens || 0 });
  }
  return days;
}

// A task's job, and who did it: "Claude Sonnet 5.6, fallback used 2 times", or "Gemini 3.8 Flash" and the tag "Fallback".
// Where there is little room, a line breaks between its parts, never inside one (owner-whole).
function Job({ task }) {
  return (
    <>
      <span className="owner-whole">{task.job_label}</span>
      {task.more_jobs ? (
        <>
          {' '}
          <span className="owner-dash owner-whole">+ {count(task.more_jobs)} more</span>
        </>
      ) : null}
      {task.older ? <OlderTag /> : null}
      <span className="owner-sub">
        {whoLine(task).map((part, n) => (
          <Fragment key={part}>
            {n ? ' ' : null}
            <span className="owner-whole">{part}</span>
          </Fragment>
        ))}
        {task.by_fallback ? <FallbackTag /> : null}
      </span>
    </>
  );
}

function Cost({ task }) {
  if (task.cost_usd === null && task.cost_unknown) return <CostNote status="unknown" />;
  const [amount, ...words] = billed(task).split(' '); // "$0.08" and "of it billed"
  return (
    <>
      {cost(task.cost_usd)}
      {amount ? (
        <span className="owner-sub">
          {amount} <span className="owner-whole">{words.join(' ')}</span>
        </span>
      ) : null}
    </>
  );
}

function columns(userLink) {
  return [
    { key: 'when', label: 'When (UTC)', className: 'owner-pin', render: (task) => time(task.started_at) },
    {
      key: 'title',
      label: 'Task',
      grow: true,
      render: (task) => (
        <span className="owner-task-title">
          <span className="owner-clip" title={task.title}>
            {task.title}
          </span>
          {task.filled_in ? <FilledInTag /> : null}
        </span>
      ),
    },
    { key: 'job', label: 'Job', className: 'owner-name-cell owner-fit', render: (task) => <Job task={task} /> },
    {
      key: 'user',
      label: 'User',
      render: (task) =>
        task.user_id ? (
          <Link
            className="owner-link"
            onClick={(event) => event.stopPropagation()}
            title={task.user_name}
            to={userLink(task.user_id)}
          >
            {task.user_name}
          </Link>
        ) : (
          <span className="owner-dash">User unknown</span>
        ),
    },
    { key: 'duration', label: 'Duration', numeric: true, sortable: true, render: (task) => duration(task.duration_s) },
    { key: 'tokens', label: 'Tokens', numeric: true, sortable: true, render: (task) => tokens(task.tokens) },
    {
      key: 'cost',
      label: 'Estimated cost',
      numeric: true,
      sortable: true,
      render: (task) => <Cost task={task} />,
    },
    { key: 'outcome', label: 'Outcome', render: (task) => <OutcomeChip outcome={task.outcome} /> },
  ];
}

export default function AiUsePage() {
  usePageTitle('AI use');
  const range = useRange();
  const [params, setParams] = useSearchParams();
  const [by, setBy] = useState('job');
  const job = params.get('job') || undefined;
  const model = params.get('model') || undefined;
  const fallback = params.get('fallback') ? true : undefined;
  const userId = params.get('user_id') || undefined;
  const sortKey = SORTS.includes(params.get('sort')) ? params.get('sort') : undefined;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const filters = { ...range.query, job, model, fallback, user_id: userId };
  const summary = useAiSummary({ ...filters, group_by: by });
  const days = useAiSummary({ ...filters, group_by: 'day' });
  const list = useAiTasks({ ...filters, sort: sortKey || 'time', page });
  const problems = useProblems({ ...range.query, user_id: userId });

  // The address with other filters, sort or page; a new filter or sort starts again at page 1.
  const changed = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)));
    if (!('page' in changes)) next.delete('page');
    return next;
  };
  const set = (changes) => setParams(changed(changes));

  const header = (
    <PageHeader
      actions={<RangeMenu />}
      subtitle="Where the AI goes. Costs are estimates, without VAT."
      title="AI use"
    />
  );
  const failed = summary.error || days.error || list.error;
  if (failed || !summary.data || !days.data || !list.data) {
    return (
      <>
        {header}
        {failed ? (
          <LoadError error={failed} retry={() => [summary, days, list].forEach((q) => q.refetch())} />
        ) : (
          <Loading />
        )}
      </>
    );
  }
  const { total, job_label: jobLabel, claude_billed: claudeBilled } = summary.data;
  const userName = list.data.items.find((task) => task.user_id === userId)?.user_name;
  const userLink = (id) => range.linkTo(`/owner/users/${id}`);
  const chips = [
    job ? [`Job: ${jobLabel || job}`, 'job'] : null,
    model ? [`Model: ${modelName(model)}`, 'model'] : null,
    userId ? [`User: ${userName || 'this user'}`, 'user_id'] : null,
    fallback ? ['Done by the fallback', 'fallback'] : null,
  ].filter(Boolean);
  return (
    <>
      {header}
      <DataNote completeFrom={summary.data.complete_from} start={range.start} />
      {claudeBilled === false ? (
        <p className="owner-note" role="note">
          <InfoOutlined aria-hidden="true" />
          <span>Test set-up: Claude&apos;s work here isn&apos;t billed. Its costs show what it would cost.</span>
        </p>
      ) : null}
      {chips.length ? (
        <div className="owner-filters">
          {chips.map(([label, key]) => (
            <Chip key={key} label={label} onDelete={() => set({ [key]: null })} />
          ))}
        </div>
      ) : null}
      <div
        className="owner-tiles"
        data-count="4"
        data-refreshing={summary.isPlaceholderData || problems.isPlaceholderData ? 'true' : undefined}
      >
        <StatTile
          context={`${count(total.calls)} AI calls`}
          hint="A task is one piece of work, such as marking an assessment. It can make several AI calls."
          icon={DataUsageOutlined}
          label="AI tasks"
          value={count(total.tasks)}
        />
        <StatTile
          context={billed(total, 'Not billed')}
          icon={PaymentsOutlined}
          label="Estimated cost"
          value={cost(total.cost_usd ?? 0)}
        />
        <StatTile
          context={`${tokens(total.cached_tokens, { short: true })} cached`}
          icon={TokenOutlined}
          label="Tokens"
          value={tokens(total.tokens, { short: true })}
        />
        <StatTile
          context={
            job || model || fallback ? 'In all tasks' : `In ${count(total.tasks)} task${total.tasks === 1 ? '' : 's'}`
          }
          icon={ReportProblemOutlined}
          label="Tasks to check"
          to={range.linkTo('/owner/problems', { user_id: userId })}
          tone={problems.data?.total ? 'warn' : undefined}
          value={problems.data ? count(problems.data.total) : '—'}
        />
      </div>
      <div className="owner-grid">
        <div className="owner-span-12" data-refreshing={days.isPlaceholderData ? 'true' : undefined}>
          <ChartCard
            completeFrom={summary.data.complete_from}
            format={cost}
            lines={(point) => [`${count(point.tasks)} AI tasks`, `${tokens(point.tokens, { short: true })} tokens`]}
            points={everyDay(days.data.groups, range.start, range.end)}
            title={jobLabel ? `${jobLabel}: estimated cost per day` : 'Estimated cost per day'}
          />
        </div>
        <div className="owner-span-12" data-refreshing={summary.isPlaceholderData ? 'true' : undefined}>
          <WhereItGoes
            by={by}
            empty={`No AI use ${range.during}.`}
            linkTo={(filter) => `/owner/ai?${changed(filter)}`}
            onBy={setBy}
            summary={summary.data}
            userLink={userLink}
          />
        </div>
      </div>
      <OwnerTable
        columns={columns(userLink)}
        empty={`No AI use ${range.during}.`}
        label="AI tasks"
        onPage={(next) => set({ page: next })}
        onSort={(next) => set({ sort: next && next.order === 'desc' ? next.key : null })}
        page={{ page, pageSize: list.data.page_size, total: list.data.total }}
        refreshing={list.isPlaceholderData}
        rowKey={(task) => `${task.task_kind}:${task.task_id}`}
        rowTo={(task) => taskLink(task.task_kind, task.task_id)}
        rows={list.data.items}
        sort={sortKey ? { key: sortKey, order: 'desc' } : null}
        tight
        toolbar={<h2 className="owner-card-title">AI tasks</h2>}
      />
      <CostNotes during={range.during} unused={total.unused_usd} />
    </>
  );
}
