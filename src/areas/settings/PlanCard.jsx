// The plan card (Phase 1.53, design §3.4 and §3.11): the plan's name at 20 px, a chip only for a state that isn't normal, one
// or two lines and the buttons. Settings and the organisation page both draw their card with it, from planCard.js's view.
// Area: settings

import { Link as RouterLink } from 'react-router-dom';
import { Button, Link } from '@mui/material';
import './credits.css';
import './plan.css';

export function PlanChip({ chip }) {
  return (
    <span className="mst-plan-chip" data-tone={chip.tone}>
      {chip.label}
    </span>
  );
}

/** `card` is { title, chip, lines, link, actions, note } from planCard.js; `onAction(id)` runs a button; `children` go below. */
export default function PlanCard({ card, onAction, busy = false, children }) {
  return (
    <section className="mst-g1 mst-rim mst-plan" data-mst="plan-card">
      <div className="mst-plan-head">
        <h3 className="mst-plan-name">{card.title}</h3>
        {card.chip ? <PlanChip chip={card.chip} /> : null}
      </div>
      {card.lines.map((line, index) => (
        <p className={index === 0 ? 'mst-plan-line' : 'mst-plan-line2'} key={line}>
          {line}
        </p>
      ))}
      {card.link ? (
        <Link className="mst-plan-usage" component={RouterLink} data-mst="plan-usage-link" to={card.link.to}>
          {card.link.label}
        </Link>
      ) : null}
      {card.actions.length ? (
        <div className="mst-plan-actions">
          {card.actions.map((action) => (
            <Button
              data-mst={`plan-${action.id}`}
              disabled={busy}
              key={action.id}
              onClick={() => onAction(action.id)}
              variant={action.variant}
            >
              {action.label}
            </Button>
          ))}
        </div>
      ) : null}
      {card.note ? (
        <p className="mst-plan-note" data-mst="payments-off">
          {card.note}
        </p>
      ) : null}
      {children}
    </section>
  );
}
