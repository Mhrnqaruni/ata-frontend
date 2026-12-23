// One AI task (/owner/ai/tasks/:task_kind/:task_id) as a log: what went wrong, what happened, each call (§3.8).
// In A9's order: the problem, what happened, the tiles, the calls, then everything MST kept, as plain text.
// Area: owner

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button } from '@mui/material';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import DataUsageOutlined from '@mui/icons-material/DataUsageOutlined';
import TokenOutlined from '@mui/icons-material/TokenOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import PageHeader from '../../../components/common/PageHeader';
import { callsLine, whoDidIt } from '../aiModels/fallbackWords';
import { CostNote, FilledInTag, OutcomeChip } from '../components/Chips';
import LogTimeline from '../components/LogTimeline';
import { LoadError, Loading } from '../components/PageState';
import StatTile from '../components/StatTile';
import TextViewer from '../components/TextViewer';
import { billed, cost, count, duration, time, tokens } from '../format';
import { useAiTask } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

const FIRST_CALLS = 50;
const sum = (calls, key) => calls.reduce((total, call) => total + (call[key] || 0), 0);
const hhmm = (value) => time(value).split(', ')[1];

// The payloads "What happened" already shows, so Content doesn't repeat them.
const SHOWN = { ai_tool_request: ['request', 'output'] };

// "1 student", "3 students".
const some = (n, one, many) => `${count(n)} ${n === 1 ? one : many}`;

// A marking run in one sentence, whose verb follows its outcome (design review D2): it never says "Marked" when
// the run failed.
function MarkingRun({ task, summary }) {
  const to = `/owner/assessments/${encodeURIComponent(summary.assessment_id)}`;
  const counts = `${some(summary.students, 'student', 'students')}, ${some(summary.answers, 'answer', 'answers')}`;
  if (task.outcome === 'failed') {
    return (
      <>
        Marking stopped.{' '}
        <Link className="owner-link" to={to}>
          The assessment
        </Link>
        : {counts}.
      </>
    );
  }
  return (
    <>
      Marked{' '}
      <Link className="owner-link" to={to}>
        the assessment
      </Link>
      {task.outcome === 'partly_failed' ? ', with answers held' : ''}: {counts}, {count(summary.held)} held for the
      teacher.
    </>
  );
}

// What the task's own record says of it, or nothing.
function recordWords(task) {
  const { summary } = task;
  if (task.task_kind === 'assessment' && summary.assessment_id) return <MarkingRun summary={summary} task={task} />;
  if (task.task_kind === 'dictation')
    return summary.expired ? 'The transcript has expired.' : 'The transcript is under Content.';
  if (summary.note) return summary.note;
  return summary.messages === undefined ? null : `${count(summary.messages)} messages in the chat.`;
}

// What it was, then which AI did it, with the fallback's part in bold (Phase 1.70, design.md §3.8).
function WhatHappened({ task }) {
  const words = recordWords(task);
  const [who, byFallback] = whoDidIt(task);
  const tool = task.task_kind === 'ai_tool_request';
  return (
    <>
      {words || who || !tool ? (
        <p className="owner-happened">
          {words} {who}
          {byFallback ? (
            <>
              <strong>{byFallback}</strong>.
            </>
          ) : null}{' '}
          {words || tool ? null : "Each call and what MST kept are below. Prompts aren't kept."}
        </p>
      ) : null}
      {tool ? (
        <div className="owner-happened">
          <TextViewer expanded title="The teacher's request" value={task.content.request} />
          <TextViewer expanded title="The AI's output" value={task.content.output?.content ?? task.content.output} />
        </div>
      ) : null}
    </>
  );
}

function CostTile({ task }) {
  const status = task.timeline.some((call) => call.cost_status === 'no_price') ? 'no_price' : 'unknown';
  const unknown = task.cost_usd === null || task.cost_usd === undefined;
  return (
    <StatTile
      context={!unknown && task.cost_unknown ? "Some calls' cost can't be known" : billed(task, 'Not billed')}
      icon={PaymentsOutlined}
      label="Estimated cost"
      tone={unknown && task.cost_unknown ? 'warn' : undefined}
      value={unknown && task.cost_unknown ? <CostNote status={status} /> : cost(task.cost_usd ?? 0)}
    />
  );
}

export default function AiTaskPage() {
  const { task_kind: kind, task_id: id } = useParams();
  const { data: task, error, isLoading, refetch } = useAiTask(kind, id);
  const [expanded, setExpanded] = useState(undefined);
  const [allCalls, setAllCalls] = useState(false);
  usePageTitle(task?.title || 'AI task');
  if (isLoading || error) {
    return (
      <>
        <PageHeader backLabel="AI use" backTo="/owner/ai" title="AI task" />
        {error ? <LoadError error={error} retry={refetch} /> : <Loading />}
      </>
    );
  }
  const calls = allCalls ? task.timeline : task.timeline.slice(0, FIRST_CALLS);
  // A call's own "Filled in" tag tells it from the live ones only in a task that has both (D13); the header's badge
  // says the rest. It's judged on every call of the task, not just the ones shown.
  const mixed = task.timeline.some((call) => call.filled_in) && task.timeline.some((call) => !call.filled_in);
  const shown = SHOWN[task.task_kind] || [];
  const payloads = Object.entries(task.content).filter(([key]) => !shown.includes(key));
  const who = [task.user_name || 'User unknown', task.organization, `${time(task.started_at)} UTC`].filter(Boolean);
  // "In 651,301 (434,205 cached) · Out 108,537 · Thinking 108,537": a word and its number stay on one line, and no line
  // starts with a dot.
  const all = (name, key) => `${name}\u00a0${tokens(sum(task.timeline, key))}`;
  const inAndOut = [
    `${all('In', 'input_tokens')} (${tokens(sum(task.timeline, 'cached_tokens'))} cached)`,
    all('Out', 'output_tokens'),
    all('Thinking', 'thinking_tokens'),
  ].join('\u00a0· ');
  return (
    <>
      <PageHeader
        backLabel="AI use"
        backTo="/owner/ai"
        breadcrumbs={[{ label: 'AI use', to: '/owner/ai' }, { label: task.title }]}
        subtitle={who.join(' · ')}
        title={task.title}
        titleAdornment={
          <>
            <OutcomeChip outcome={task.outcome} />
            {task.filled_in ? <FilledInTag /> : null}
          </>
        }
      />
      {task.problem ? (
        <Alert className="owner-problem-alert" severity={task.outcome === 'failed' ? 'error' : 'warning'}>
          {task.problem}
        </Alert>
      ) : null}
      <section className="owner-card owner-section">
        <header className="mst-card-head owner-card-head">
          <h2>What happened</h2>
        </header>
        <WhatHappened task={task} />
      </section>
      <div className="owner-tiles" data-count="4">
        <StatTile
          context={`Started ${hhmm(task.started_at)} UTC`}
          icon={ScheduleRounded}
          label="Duration"
          value={duration(task.duration_s)}
        />
        <StatTile context={callsLine(task)} icon={DataUsageOutlined} label="AI calls" value={count(task.calls)} />
        <StatTile
          context={task.tokens > 0 ? inAndOut : undefined}
          icon={TokenOutlined}
          label="Tokens"
          value={tokens(task.tokens, { short: true })}
        />
        <CostTile task={task} />
      </div>
      <section className="owner-card owner-section">
        <header className="mst-card-head owner-card-head">
          <h2>AI calls</h2>
          <span className="owner-head-actions">
            <Button data-mst="owner-expand-all" onClick={() => setExpanded(true)} size="small">
              Expand all
            </Button>
            <Button onClick={() => setExpanded(false)} size="small">
              Collapse all
            </Button>
          </span>
        </header>
        <LogTimeline calls={calls} expanded={expanded} mixed={mixed} />
        {calls.length < task.timeline.length ? (
          <Button className="owner-more" onClick={() => setAllCalls(true)} size="small">
            Show all {count(task.timeline.length)} calls
          </Button>
        ) : null}
      </section>
      {payloads.length ? (
        <section className="owner-card owner-section">
          <header className="mst-card-head owner-card-head">
            <h2>Content</h2>
          </header>
          <div className="owner-content">
            {payloads.map(([key, value]) => (
              <TextViewer expanded={expanded} key={key} title={key[0].toUpperCase() + key.slice(1)} value={value} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
