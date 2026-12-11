// "What things cost" on Settings → Usage (Phase 1.61, design §3.4, SOT-7): the price list from plans/me, the free line and the
// repeats line. Every kind of AI work appears once, with its cost or why it is free (SOT-1.9).
// Area: settings

import { costRows } from './meters';
import { CREDITS, figure } from './creditWords';
import './credits.css';
import './usage.css';

/** `me` is plansService.readPlanMe's answer in credit mode: its `costs` and `pagesPerScript`. */
export default function CreditCosts({ me }) {
  return (
    <section className="mst-g1 mst-rim mst-usage-card mst-credits-costs" data-mst="usage-costs">
      <h3 className="mst-card-title">{CREDITS.costsTitle}</h3>
      <ul className="mst-cost-list">
        {costRows(me).map((row) => (
          <li data-mst={`cost-${row.key}`} key={row.key}>
            <span className="mst-cost-name">
              {row.name}
              {row.hint ? <small>{row.hint}</small> : null}
            </span>
            <strong className="mst-cost-num">{figure(row.cost)}</strong>
          </li>
        ))}
      </ul>
      <p className="mst-cost-note" data-mst="cost-free">
        {CREDITS.free}
      </p>
      <p className="mst-cost-note" data-mst="cost-repeats">
        {CREDITS.repeats}
      </p>
    </section>
  );
}
