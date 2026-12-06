// The Launch and Early access cards of Plan settings (SOT-20.1, SOT-21.1): the launch date (now or later, fixed once
// it has arrived), the cut-off (never before the launch) and the end of early access (only later).
// Area: owner

import { Button } from '@mui/material';
import LabeledField from '../../../components/auth/LabeledField';
import FormSection from './FormSection';
import { launchState, settingsToForm } from './settingsRules';
import { ukTime } from './ukTime';

// What the launch is, in a sentence, from the stored settings.
export function launchWords(state) {
  if (state.state === 'off') return "Plans aren't launched yet. Teachers see no plan, and nothing is limited.";
  const when = `${ukTime(state.at)} (UK time)`;
  if (state.state === 'scheduled') return `Plans launch on ${when}. You can change or clear the date until then.`;
  return `Plans launched on ${when}. The date can't change now.`;
}

export function LaunchCard({ settings, form, errors, patch }) {
  const state = launchState(settings);
  const stored = settingsToForm(settings).launch;
  return (
    <FormSection id="launch" title="Launch">
      <p className="owner-launch-state" data-state={state.state}>
        {launchWords(state)}
      </p>
      {state.locked ? null : (
        <div className="owner-form-row" data-cols="2">
          <LabeledField
            disabled={form.launchNow}
            error={Boolean(errors.launch)}
            helperText={
              errors.launch ||
              (form.launchNow
                ? 'Plans launch as soon as you save.'
                : 'Pick now or a later time. Blank keeps plans dormant.')
            }
            id="launch-at"
            label="Launch date and time (UK time)"
            onChange={(event) => patch({ launch: event.target.value })}
            type="datetime-local"
            value={form.launchNow ? '' : form.launch}
          />
          <div className="owner-form-buttons">
            <Button
              onClick={() => patch({ launchNow: !form.launchNow, launch: form.launchNow ? stored : '' })}
              variant="outlined"
            >
              {form.launchNow ? 'Pick a date instead' : 'Launch now'}
            </Button>
            {stored && !form.launchNow && form.launch ? (
              <Button onClick={() => patch({ launch: '' })}>Clear the date</Button>
            ) : null}
          </div>
        </div>
      )}
    </FormSection>
  );
}

export function EarlyAccessCard({ settings, form, errors, patch }) {
  const follows = settings?.early_access_cutoff_effective ? ukTime(settings.early_access_cutoff_effective) : null;
  return (
    <FormSection id="early-access" title="Early access">
      <div className="owner-form-row" data-cols="2">
        <LabeledField
          error={Boolean(errors.cutoff)}
          helperText={
            errors.cutoff ||
            `People who signed up before this keep early access. Blank follows the launch date${
              follows ? ` (now ${follows})` : ''
            }. Never before the launch.`
          }
          id="early-cutoff"
          label="Sign-up cut-off (UK time)"
          onChange={(event) => patch({ cutoff: event.target.value })}
          type="datetime-local"
          value={form.cutoff}
        />
        <LabeledField
          error={Boolean(errors.end)}
          helperText={errors.end || 'The last day, in UK time. It can only move later.'}
          id="early-end"
          label="Early access ends"
          onChange={(event) => patch({ end: event.target.value })}
          type="date"
          value={form.end}
        />
      </div>
    </FormSection>
  );
}
