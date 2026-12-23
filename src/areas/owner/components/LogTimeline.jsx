// A task's AI calls as a log: each call's time, step, model, duration, tokens, cost and outcome, oldest first, and the
// fallback's calls tagged. A call opens to plain label–value rows and its reply as text (design §3.8, §10 A10, A12).
// Area: owner

import { useEffect, useState } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { FAILURES } from '../aiModels/fallbackWords';
import { clock, cost, duration, model, tokens } from '../format';
import { CallChip, CostNote, FallbackTag, FilledInTag } from './Chips';
import TextViewer from './TextViewer';

// A call that MST stopped, or that broke off: the AI had begun, and only its own bill knows how far it got.
const BROKE_OFF = ['too_slow', 'unreachable'];

function CallCost({ call }) {
  if (call.cost_usd === null || !['billed', 'estimate'].includes(call.cost_status))
    return <CostNote status={call.cost_status} />;
  return (
    <>
      {BROKE_OFF.includes(call.failure) ? <span className="owner-sub">at least</span> : null}
      {cost(call.cost_usd)}
    </>
  );
}

// The price set a call was costed at: "Gemini 3.7 Flash, introductory prices (to 1 Jan 2027)".
function priceUsed(price) {
  if (!price) return null;
  const period = price.period === 'introductory' ? 'introductory prices' : 'standard prices';
  return `${model(price.model)}, ${period}`;
}

// When a call started: it's kept when it ended, so its duration comes off (QA's Section 4 P3-2).
const startOf = (call) => new Date(Date.parse(call.occurred_at) - (call.duration_ms || 0));

// A call's error: its type, and its HTTP status only when that's an error (an answered call has 200: P2-1).
function errorOf(call) {
  const status = call.http_status >= 400 ? call.http_status : null;
  return [status, call.error_type].filter(Boolean).join(' · ');
}

// "24,100 (12,050 cached, 4,100 put in the cache)": what was read from the cache is cheaper, and what Claude keeps in it
// costs a little extra the first time.
function inputOf(call) {
  const cache = [
    call.cached_tokens ? `${tokens(call.cached_tokens)} cached` : '',
    call.cache_write_tokens ? `${tokens(call.cache_write_tokens)} put in the cache` : '',
  ].filter(Boolean);
  return `${tokens(call.input_tokens)}${cache.length ? ` (${cache.join(', ')})` : ''}`;
}

function Details({ call }) {
  const rows = [
    FAILURES[call.fallback_reason] ? ['Why the fallback', `The main AI ${FAILURES[call.fallback_reason].did}`] : null,
    ['Input', inputOf(call)],
    ['Output', tokens(call.output_tokens)],
    ['Thinking', tokens(call.thinking_tokens)],
    call.tool_tokens ? ['Tool', tokens(call.tool_tokens)] : null,
    ['Price used', priceUsed(call.price)],
    ['Error', errorOf(call)],
    ['Trace', call.trace_id],
  ].filter((row) => row && row[1]);
  return (
    <div className="owner-call-body">
      <dl className="owner-call-rows">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {call.reply ? <TextViewer expanded title="Reply" value={call.reply} /> : null}
    </div>
  );
}

function Call({ call, expanded, mixed }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (expanded !== undefined) setOpen(expanded);
  }, [expanded]);
  return (
    <li className="owner-call" data-open={open ? 'true' : 'false'}>
      <button aria-expanded={open} className="owner-call-head" onClick={() => setOpen(!open)} type="button">
        <ExpandMoreRounded aria-hidden="true" className="owner-viewer-arrow" />
        <span className="owner-call-time">{clock(startOf(call))}</span>
        <span className="owner-call-step">{call.step || 'Call'}</span>
        <span className="owner-call-model">{model(call.model)}</span>
        <span className="owner-call-num">{duration((call.duration_ms || 0) / 1000)}</span>
        <span className="owner-call-num">{tokens(call.total_tokens)}</span>
        <span className="owner-call-num">
          <CallCost call={call} />
        </span>
        <CallChip call={call} />
        {call.role === 'fallback' ? <FallbackTag /> : null}
        {mixed && call.filled_in ? <FilledInTag /> : null}
      </button>
      {open ? <Details call={call} /> : null}
    </li>
  );
}

// The column heads (D14), on the same grid as a call's head: its arrow column and its tag column have no head.
function Heads() {
  return (
    <div className="owner-call-labels">
      <span />
      <span>Time (UTC)</span>
      <span>Step</span>
      <span>Model</span>
      <span className="owner-call-num">Duration</span>
      <span className="owner-call-num">Tokens</span>
      <span className="owner-call-num">Estimated cost</span>
      <span>Outcome</span>
      <span />
    </div>
  );
}

// `mixed`: the task has both live and filled-in calls, so each filled-in call is tagged; otherwise the task's own
// badge in its header says it (D13).
export default function LogTimeline({ calls, expanded, mixed }) {
  return (
    <div className="owner-log-scroll">
      {calls.length ? <Heads /> : null}
      <ol className="owner-log">
        {calls.map((call, index) => (
          <Call call={call} expanded={expanded} key={`${call.occurred_at}-${index}`} mixed={mixed} />
        ))}
      </ol>
    </div>
  );
}
