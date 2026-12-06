// The facts at the top of an account's Plan section (design §3.12, R38): the plan and its status, when it ends, the
// seats, what is paid and how, and what the sign-up checks said, in UK dates. Words only: no table.
// Area: owner

import { Tag } from '../components/Chips';
import { FLAG_WORDS } from './billingWords';
import PlanStatus from './PlanStatus';
import { endsLabel, endsWords, paymentWords, priceWords } from './planWords';
import { ukDay } from './ukTime';

function Fact({ label, children }) {
  return (
    <div className="owner-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function PlanFacts({ detail }) {
  const { space, plan, payments, flags } = detail;
  const org = space.kind === 'organization';
  return (
    <dl className="owner-fact-grid">
      <Fact label="Plan">
        <span className="owner-fact-plan">
          {plan.name || '—'}
          <PlanStatus status={plan.status} />
          {plan.derived ? (
            <Tag hint="No stored plan: it's worked out from the sign-up date and the plan settings.">Worked out</Tag>
          ) : null}
        </span>
      </Fact>
      <Fact label={endsLabel(plan)}>{endsWords(plan)}</Fact>
      {org ? (
        <Fact label="Seats">
          {plan.seats ?? '—'} · {space.members} members · {space.invites_waiting} waiting
        </Fact>
      ) : null}
      <Fact label="Price">{priceWords(plan)}</Fact>
      <Fact label="Payment">{paymentWords(payments)}</Fact>
      {plan.po_number ? <Fact label="PO number">{plan.po_number}</Fact> : null}
      {plan.billing_contact_email ? <Fact label="Billing contact">{plan.billing_contact_email}</Fact> : null}
      {plan.next_change ? (
        <Fact label="Next change">
          {plan.next_change.plan_name} on {ukDay(plan.next_change.at)}
        </Fact>
      ) : null}
      <Fact label="Signed up">{ukDay(space.created_at)}</Fact>
      {flags?.length ? (
        <Fact label="Sign-up checks">
          <span className="owner-fact-plan">
            {flags.map((flag) => (
              <Tag key={flag}>{FLAG_WORDS[flag] || flag}</Tag>
            ))}
          </span>
        </Fact>
      ) : null}
    </dl>
  );
}
