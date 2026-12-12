// The History card on Settings → Usage (Phase 1.53, design §3.5): a month picker, the month's units, a chart and the assessments.
// Phase 1.61 adds CreditHistory, "Where your credits went" (design §3.4).
// Area: settings

import { useState } from 'react';
import { Button, MenuItem, Select, Tooltip } from '@mui/material';
import { CREDITS, figure } from './creditWords';
import { dayName, monthName } from './dates';
import { assessmentRows, barTip, chartBars, creditMonth, creditMonths, kindRows, monthOptions } from './usageHistory';
import { HISTORY } from './usageWords';
import './credits.css';
import './usage.css';

function Chart({ month, asTable }) {
  const { bars, peak } = chartBars(month);
  if (asTable) {
    const rows = bars.filter((bar) => bar.scripts > 0);
    return rows.length ? (
      <table className="mst-usage-table" data-mst="chart-table">
        <thead>
          <tr>
            <th>{HISTORY.day}</th>
            <th className="mst-usage-num">{HISTORY.scripts}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((bar) => (
            <tr key={bar.day}>
              <td>{bar.label}</td>
              <td className="mst-usage-num">{bar.scripts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : (
      <p className="mst-usage-none">{HISTORY.none}</p>
    );
  }
  return (
    <div className="mst-chart-wrap">
      <div aria-hidden="true" className="mst-chart-y">
        <span>{peak}</span>
        <span>0</span>
      </div>
      <div className="mst-chart-scroll">
        <div aria-label={HISTORY.chartLabel(monthName(month.month), peak)} className="mst-chart" role="img">
          {bars.map((bar) => (
            <Tooltip arrow key={bar.day} placement="top" title={barTip(bar)}>
              <span className="mst-chart-bar" style={{ height: `${bar.height}%` }} />
            </Tooltip>
          ))}
        </div>
        <div aria-hidden="true" className="mst-chart-x">
          <span>{bars.length ? dayName(bars[0].day) : ''}</span>
          <span>{bars.length > 1 ? dayName(bars.at(-1).day) : ''}</span>
        </div>
      </div>
    </div>
  );
}

function Assessments({ month }) {
  const [all, setAll] = useState(false);
  const { rows, more } = assessmentRows(month, all);
  if (!rows.length) return <p className="mst-usage-none">{HISTORY.noAssessments}</p>;
  return (
    <>
      <table className="mst-usage-table" data-mst="by-assessment">
        <thead>
          <tr>
            <th>{HISTORY.assessment}</th>
            <th>{HISTORY.date}</th>
            <th className="mst-usage-num">{HISTORY.scripts}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id || row.title}>
              <td className="mst-usage-title">{row.title}</td>
              <td className="mst-usage-date">{row.date ? dayName(row.date.slice(0, 10)) : ''}</td>
              <td className="mst-usage-num">{row.scripts}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {more ? (
        <Button className="mst-usage-more" onClick={() => setAll(true)} size="small">
          {HISTORY.showAll}
        </Button>
      ) : null}
    </>
  );
}

/** `usage` is plansService.readUsage's answer: the months, newest first, each with its units, days and assessments. */
export default function UsageHistory({ usage }) {
  const options = monthOptions(usage);
  const [picked, setPicked] = useState('');
  const [asTable, setAsTable] = useState(false);
  const chosen = usage.months.find((row) => row.month === picked) ?? usage.months[0];
  if (!chosen) return <p className="mst-usage-none">{HISTORY.none}</p>;

  return (
    <div className="mst-history" data-mst="usage-history">
      <div className="mst-history-head">
        <h3 className="mst-card-title">{HISTORY.title}</h3>
        <Select
          data-mst="history-month"
          inputProps={{ 'aria-label': HISTORY.month }}
          onChange={(event) => setPicked(event.target.value)}
          size="small"
          value={chosen.month}
        >
          {options.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </div>
      <table className="mst-usage-table" data-mst="kind-table">
        <thead>
          <tr>
            <th>{HISTORY.kind}</th>
            <th className="mst-usage-num">{HISTORY.used}</th>
          </tr>
        </thead>
        <tbody>
          {kindRows(chosen).map((row) => (
            <tr key={row.unit}>
              <td>{row.label}</td>
              <td className="mst-usage-num">{row.used}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4 className="mst-usage-sub">{HISTORY.chartTitle}</h4>
      <Chart asTable={asTable} month={chosen} />
      <Button className="mst-usage-more" data-mst="chart-toggle" onClick={() => setAsTable((on) => !on)} size="small">
        {asTable ? HISTORY.showChart : HISTORY.showTable}
      </Button>
      <h4 className="mst-usage-sub">{HISTORY.byAssessment}</h4>
      <Assessments key={chosen.month} month={chosen} />
    </div>
  );
}

/**
 * "Where your credits went" (design §3.4): this month by action, with each count as its hint. `usage` is readUsage's answer.
 * Credit mode shows only "by action" and the last 12 months; the per-day chart and "By assessment" stay in the unit view.
 */
export function CreditHistory({ usage, limit = 0 }) {
  const month = creditMonth(usage);
  const months = creditMonths(usage, limit);
  return (
    <div className="mst-history" data-mst="credit-history">
      <h3 className="mst-card-title">{CREDITS.wentTitle}</h3>
      <h4 className="mst-usage-sub" data-mst="credit-month">
        {month.name}
      </h4>
      {month.rows.length ? (
        <ul className="mst-went-list" data-mst="credit-actions">
          {month.rows.map((row) => (
            <li data-mst={`went-${row.unit}`} key={row.unit}>
              <span className="mst-cost-name">
                {row.name}
                <small>{row.count}</small>
              </span>
              <strong className="mst-cost-num">{figure(row.credits)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mst-usage-none">{CREDITS.noneYet}</p>
      )}
      {months.length ? (
        <>
          <h4 className="mst-usage-sub">{CREDITS.last12}</h4>
          <ul className="mst-months" data-mst="credit-months">
            {months.map((row) => (
              <li data-mst={`month-${row.month}`} key={row.month}>
                <span className="mst-month-name">{row.label}</span>
                <span aria-hidden="true" className="mst-month-bar">
                  {row.fill === null ? null : <b style={{ width: `${row.fill}%` }} />}
                </span>
                <strong className="mst-cost-num">{figure(row.total)}</strong>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
