// The Edit plan form (design §3.12): the name, price and seats shown, what's included, and the limits. Trials, early
// access and credits are plan settings now, not part of a plan version (design §0). The parent holds the text.
// Area: owner

import {
  FormHelperText,
  InputAdornment,
  OutlinedInput,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import LabeledField from '../../../components/auth/LabeledField';
import FormSection from './FormSection';
import PlanCredits from './PlanCredits';
import PlanSeats from './PlanSeats';
import { COSTLY_UNITS, PERIODS, UNITS } from './billingWords';
import { monthPlaceholder } from './planRules';

const POUND = <InputAdornment position="start">£</InputAdornment>;
const NUMERIC = { inputMode: 'numeric' };

function Prices({ form, errors, patch, seats }) {
  const price = (key, id, label, placeholder) => (
    <LabeledField
      error={Boolean(errors[key])}
      helperText={errors[key]}
      id={id}
      inputProps={{ inputMode: 'decimal' }}
      label={label}
      onChange={(event) => patch({ [key]: event.target.value })}
      placeholder={placeholder}
      startAdornment={POUND}
      value={form[key]}
    />
  );
  return (
    <div className="owner-form-row">
      {price('month', 'plan-price-month', 'Price a month', monthPlaceholder(form))}
      {price('year', 'plan-price-year', 'Price a year')}
      {seats ? price('seat', 'plan-price-seat', 'Price for each extra seat a year') : null}
    </div>
  );
}

function Included({ form, flip }) {
  return (
    <div className="owner-switches">
      {UNITS.map(({ key, label }) => (
        <label className="owner-switch-row" key={key}>
          <span>{label}</span>
          <span className="owner-switch-state">{form.off[key] ? 'Switched off' : 'Included'}</span>
          <Switch checked={!form.off[key]} inputProps={{ 'aria-label': label }} onChange={() => flip(key)} />
        </label>
      ))}
    </div>
  );
}

// The four costly units by Per day, Per month and In total. A blank cell is no limit.
function LimitGrid({ form, errors, cell }) {
  const problem = Object.entries(errors).find(([key]) => /^[a-z_]+\.(day|month|total)$/.test(key))?.[1];
  return (
    <>
      <Table aria-label="Limits" className="mst-table owner-grid-table" size="small">
        <TableHead>
          <TableRow>
            <TableCell>Unit</TableCell>
            {PERIODS.map(({ key, label }) => (
              <TableCell key={key}>{label}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {COSTLY_UNITS.map((unit) => (
            <TableRow key={unit.key}>
              <TableCell component="th" scope="row">
                {unit.label}
              </TableCell>
              {PERIODS.map((period) => (
                <TableCell key={period.key}>
                  <OutlinedInput
                    error={Boolean(errors[`${unit.key}.${period.key}`])}
                    inputProps={{ ...NUMERIC, 'aria-label': `${unit.label} ${period.label.toLowerCase()}` }}
                    onChange={(event) => cell(unit.key, period.key, event.target.value)}
                    placeholder="No limit"
                    size="small"
                    value={form.grid[unit.key][period.key]}
                  />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {problem ? <FormHelperText error>{problem}</FormHelperText> : null}
    </>
  );
}

// The unit limits, "Other AI actions per day" and the fair-use ceiling: today's controls, kept as they are. They sit in
// the Limits card while credits are off, and in the Credits card's fold while credits are on.
function LimitFields({ paid, form, errors, patch, cell }) {
  return (
    <>
      <LimitGrid cell={cell} errors={errors} form={form} />
      <div className="owner-form-row">
        <LabeledField
          error={Boolean(errors.otherDay)}
          helperText={errors.otherDay}
          id="plan-other-day"
          inputProps={NUMERIC}
          label="Other AI actions per day"
          onChange={(event) => patch({ otherDay: event.target.value })}
          placeholder="No limit"
          value={form.otherDay}
        />
        {paid ? (
          <LabeledField
            error={Boolean(errors.ceiling)}
            helperText={
              errors.ceiling ||
              "Marking stops at this many scripts a month, so it's above the monthly limit. Blank means the monthly limit is hard."
            }
            id="plan-ceiling"
            inputProps={NUMERIC}
            label="Fair-use ceiling"
            onChange={(event) => patch({ ceiling: event.target.value })}
            placeholder="No ceiling"
            value={form.ceiling}
          />
        ) : null}
      </div>
    </>
  );
}

// `credits` is { on, amount }: whether credits are on, and the plan's amount in words (SOT-9).
export default function PlanForm({ plan, form, errors, onChange, credits = { on: false, amount: null } }) {
  const paid = plan.code !== 'teacher_free';
  const patch = (changes) => onChange({ ...form, ...changes });
  const cell = (unit, period, value) =>
    onChange({ ...form, grid: { ...form.grid, [unit]: { ...form.grid[unit], [period]: value } } });
  const flip = (unit) => onChange({ ...form, off: { ...form.off, [unit]: !form.off[unit] } });
  const limits = <LimitFields cell={cell} errors={errors} form={form} paid={paid} patch={patch} />;
  return (
    <>
      <FormSection title="Name and price shown">
        <div className="owner-form-row" data-cols="2">
          <LabeledField
            error={Boolean(errors.name)}
            helperText={errors.name}
            id="plan-name"
            inputProps={{ maxLength: 80 }}
            label="Plan name"
            onChange={(event) => patch({ name: event.target.value })}
            value={form.name}
          />
        </div>
        {paid ? (
          <Prices errors={errors} form={form} patch={patch} seats={plan.kind === 'organization'} />
        ) : (
          <p className="owner-form-hint">Teacher Free has no price.</p>
        )}
        {form.seats ? (
          <PlanSeats errors={errors} onChange={(seats) => patch({ seats })} plan={plan} seats={form.seats} />
        ) : null}
      </FormSection>
      <FormSection note="Switch an AI feature off to refuse it on this plan" title="What's included">
        <Included flip={flip} form={form} />
      </FormSection>
      {credits.on ? (
        <PlanCredits amount={credits.amount} plan={plan}>
          {limits}
        </PlanCredits>
      ) : (
        <FormSection note="Blank means no limit" title="Limits">
          {limits}
        </FormSection>
      )}
    </>
  );
}
