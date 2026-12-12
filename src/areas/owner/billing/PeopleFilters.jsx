// The filters of the people lists (design §3.12), for a table's toolbar: a plan, a status, "Trials ending in 7 days"
// and "Usage over 80%". They write to the address, through `set` (listState.withChanges), and so go back to page 1.
// Area: owner

import { MenuItem, Select, ToggleButton } from '@mui/material';
import { PLAN_FILTER, STATUS_FILTER } from './billingWords';

function Pick({ label, all, options, value, onChange }) {
  return (
    <Select
      className="owner-filter"
      displayEmpty
      inputProps={{ 'aria-label': label }}
      onChange={(event) => onChange(event.target.value)}
      size="small"
      value={value}
    >
      <MenuItem value="">{all}</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </Select>
  );
}

export default function PeopleFilters({ filters, set }) {
  return (
    <>
      <Pick
        all="All plans"
        label="Plan"
        onChange={(plan) => set({ plan })}
        options={PLAN_FILTER}
        value={filters.plan}
      />
      <Pick
        all="All statuses"
        label="Status"
        onChange={(status) => set({ status })}
        options={STATUS_FILTER}
        value={filters.status}
      />
      <ToggleButton onChange={() => set({ trial: !filters.trial })} selected={filters.trial} size="small" value="trial">
        Trials ending in 7 days
      </ToggleButton>
      <ToggleButton onChange={() => set({ over: !filters.over })} selected={filters.over} size="small" value="over">
        Low on credits
      </ToggleButton>
    </>
  );
}
