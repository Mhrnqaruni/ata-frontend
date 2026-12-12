// An organization plan's seat fields on Edit plan (SOT-6, design §3.4): Seats included and Most seats, each from 1 to
// 5,000, with their helps and the sentences about organizations already on the plan. The parent holds the text.
// Area: owner

import LabeledField from '../../../components/auth/LabeledField';
import { SEAT_WORDS, seatHelp } from './planRules';
import './planPages.css';

const NUMERIC = { inputMode: 'numeric' };

export default function PlanSeats({ plan, seats, errors, onChange }) {
  const field = (key, id, label, error) => (
    <LabeledField
      error={Boolean(error)}
      helperText={error || seatHelp(plan, key, seats[key].trim() === '')}
      id={id}
      inputProps={NUMERIC}
      label={label}
      onChange={(event) => onChange({ ...seats, [key]: event.target.value })}
      value={seats[key]}
    />
  );
  return (
    <>
      <div className="owner-form-row owner-seats-row">
        {field('included', 'plan-seats-included', 'Seats included', errors.seatsIncluded)}
        {field('most', 'plan-seats-most', 'Most seats', errors.seatsMax)}
      </div>
      <p className="owner-plan-note">{SEAT_WORDS.keptHow}</p>
      {plan.code === 'department' ? <p className="owner-plan-note">{SEAT_WORDS.trials}</p> : null}
    </>
  );
}
