// Plan settings (design §0, §3.12; Phase 1.62 §3.1): the settings that belong to no one plan and save without a plan
// version, in cards by use (§3.19, A12): Credits first, Launch (LaunchFields) and Terms at the foot.
// Area: owner

import { Alert, OutlinedInput, Switch, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import LabeledField from '../../../components/auth/LabeledField';
import Fold from '../components/Fold';
import CreditAmountsFields, { CreditRow } from './CreditAmountsFields';
import FormSection from './FormSection';
import { UNITS } from './billingWords';
import { EarlyAccessCard, LaunchCard } from './LaunchFields';
import {
  CREDIT_WORDS,
  creditRows,
  creditsOn,
  otherSettings,
  sinceWords,
  trialAutoHint,
  trialAutoState,
  wholeOf,
} from './settingsRules';

const NUMERIC = { inputMode: 'numeric' };

// One unit per row, one number each: the trial's daily ceilings, and the credits each action costs.
function UnitTable({ label, head, rows, values, errorKeyPrefix, errors, onCell, placeholder }) {
  return (
    <Table aria-label={label} className="mst-table owner-grid-table" size="small">
      <TableHead>
        <TableRow>
          <TableCell>Unit</TableCell>
          <TableCell>{head}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map(({ key, label: name }) => (
          <TableRow key={key}>
            <TableCell component="th" scope="row">
              {name}
            </TableCell>
            <TableCell>
              <OutlinedInput
                error={Boolean(errors[`${errorKeyPrefix}.${key}`])}
                inputProps={{ ...NUMERIC, 'aria-label': `${name}: ${head.toLowerCase()}` }}
                onChange={(event) => onCell(key, event.target.value)}
                placeholder={placeholder}
                size="small"
                value={values[key]}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const firstProblem = (errors, prefix) => Object.entries(errors).find(([key]) => key.startsWith(`${prefix}.`))?.[1];

// The terms versions: shown, not changed here. Changing one asks every account to accept again.
function TermsCard({ settings }) {
  const other = otherSettings(settings);
  const fact = (label, value) => (
    <div className="owner-fact">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <FormSection
      id="terms"
      note="Not changed here: a new version asks every account to accept again"
      title="Terms versions"
    >
      <dl className="owner-fact-grid">
        {fact('Terms version', other.termsVersion || '—')}
        {fact('Organization terms version', other.orgTermsVersion || '—')}
      </dl>
    </FormSection>
  );
}

// Automatic trials (Phase 1.67, design §3.11, SOT-8): while it's off, new sign-ups get no trial and trials already
// running carry on. Its state is in words as well, and it saves with the page's Save bar.
function TrialSwitch({ settings, form, patch }) {
  return (
    <div className="owner-switches">
      <label className="owner-switch-row" data-mst="owner-trial-auto">
        <span>Automatic trials</span>
        <span className="owner-switch-state">{trialAutoState(form, settings)}</span>
        <Switch
          checked={form.trialAuto}
          inputProps={{ 'aria-label': 'Automatic trials', 'aria-describedby': 'trial-auto-hint' }}
          onChange={(event) => patch({ trialAuto: event.target.checked })}
        />
      </label>
      <p className="owner-form-hint" id="trial-auto-hint">
        {trialAutoHint(form, settings)}
      </p>
    </div>
  );
}

// Trials, one row of three (design §3.1): the two lengths and the seats a new organization's trial starts with. Then
// the Automatic trials switch, under them (design §3.11).
function TrialsCard({ settings, form, errors, patch }) {
  return (
    <FormSection id="trials" title="Trials">
      <div className="owner-form-row">
        <LabeledField
          error={Boolean(errors.trialPersonal)}
          helperText={errors.trialPersonal || "How many days a teacher's trial lasts, with Pro's features."}
          id="trial-personal"
          inputProps={NUMERIC}
          label="Teacher trial (days)"
          onChange={(event) => patch({ trialPersonal: event.target.value })}
          value={form.trialPersonal}
        />
        <LabeledField
          error={Boolean(errors.trialOrg)}
          helperText={errors.trialOrg || 'Days a new organisation has full use. 0 means none.'}
          id="trial-org"
          inputProps={NUMERIC}
          label="Organisation trial (days)"
          onChange={(event) => patch({ trialOrg: event.target.value })}
          value={form.trialOrg}
        />
        <LabeledField
          error={Boolean(errors.trialSeats)}
          helperText={
            errors.trialSeats ||
            "The seats a new organisation's trial starts with. Organisations already in a trial keep theirs."
          }
          id="trial-seats"
          inputProps={NUMERIC}
          label="Organisation trial seats"
          onChange={(event) => patch({ trialSeats: event.target.value })}
          value={form.trialSeats}
        />
      </div>
      <TrialSwitch form={form} patch={patch} settings={settings} />
    </FormSection>
  );
}

// The controls that do nothing while credits are on (SOT-9), kept for a rollback in the one fold: the trial's daily
// limits and the first class set in scripts. While credits are off they apply, so the fold shows open.
function OffControls({ on, form, errors, patch, cell }) {
  return (
    <Fold defaultOpen={!on} title={CREDIT_WORDS.fold}>
      <UnitTable
        errorKeyPrefix="ceiling"
        errors={errors}
        head="Per day"
        label="Daily limits in a trial or early access"
        onCell={cell('ceilings')}
        placeholder="No limit"
        rows={UNITS}
        values={form.ceilings}
      />
      <p className="owner-form-hint">
        {firstProblem(errors, 'ceiling') || 'Daily limits for trial and early-access accounts. Blank means no limit.'}
      </p>
      <div className="owner-form-row" data-cols="2">
        <LabeledField
          error={Boolean(errors.firstClass)}
          helperText={
            errors.firstClass ||
            'Scripts a new teacher on Free can mark once, on top of the monthly allowance. 0 means none.'
          }
          id="first-class-set"
          inputProps={NUMERIC}
          label="First class set (scripts)"
          onChange={(event) => patch({ firstClass: event.target.value })}
          value={form.firstClass}
        />
      </div>
    </Fold>
  );
}

// One Credits card (design §3.1): "On since", the amounts, what each action costs, pages per script, and the fold.
function CreditsCard({ settings, form, errors, patch, cell }) {
  const on = creditsOn(settings);
  return (
    <FormSection id="credits" note={sinceWords(settings) || null} title="Credits">
      <CreditAmountsFields amounts={form.amounts} errors={errors} on={on} onChange={cell('amounts')} />
      <h3 className="owner-credit-subhead">
        Credits per action
        {on ? null : <span className="owner-credit-note">{CREDIT_WORDS.costsOff}</span>}
      </h3>
      <div className="owner-credit-group">
        {creditRows(settings).map(({ key, label }) => (
          <CreditRow
            error={errors[`credits.${key}`]}
            id={`cost-${key}`}
            key={key}
            label={label}
            onChange={(value) => cell('credits')(key, value)}
            suffix={wholeOf(form.credits[key]) === 1 ? 'credit' : 'credits'}
            value={form.credits[key]}
          />
        ))}
      </div>
      <div className="owner-form-row" data-cols="2">
        <LabeledField
          error={Boolean(errors.pages)}
          helperText={errors.pages || 'A paper of this many pages or fewer counts as one script.'}
          id="pages-per-script"
          inputProps={NUMERIC}
          label="Pages per script"
          onChange={(event) => patch({ pages: event.target.value })}
          value={form.pages}
        />
      </div>
      <OffControls cell={cell} errors={errors} form={form} on={on} patch={patch} />
    </FormSection>
  );
}

export default function SettingsForm({ settings, form, errors, onChange }) {
  const patch = (changes) => onChange({ ...form, ...changes });
  const cell = (group) => (key, value) => onChange({ ...form, [group]: { ...form[group], [key]: value } });
  const missing = settings?.support_contact_missing;
  return (
    <>
      <CreditsCard cell={cell} errors={errors} form={form} patch={patch} settings={settings} />
      <TrialsCard errors={errors} form={form} patch={patch} settings={settings} />
      <FormSection id="signups" title="Sign-up checks">
        <div className="owner-form-row" data-cols="2">
          <LabeledField
            error={Boolean(errors.domains)}
            helperText={
              errors.domains || 'Sign-ups from these domains start on Teacher Free, with no trial. One a line.'
            }
            id="blocked-domains"
            label="No trial for these email domains"
            minRows={4}
            multiline
            onChange={(event) => patch({ domains: event.target.value })}
            placeholder="mailinator.com"
            value={form.domains}
          />
        </div>
      </FormSection>
      <FormSection id="support" title="Support contact">
        {missing ? (
          <Alert data-mst="owner-support-warning" severity="warning">
            No support contact is set, so teachers see no contact links until you add one.
          </Alert>
        ) : null}
        <div className="owner-form-row" data-cols="2">
          <LabeledField
            error={Boolean(errors.support)}
            helperText={errors.support || 'An email address, or an address starting with https://. Shown to teachers.'}
            id="support-contact"
            inputProps={{ maxLength: 300 }}
            label="Support contact"
            onChange={(event) => patch({ support: event.target.value })}
            value={form.support}
          />
        </div>
      </FormSection>
      <EarlyAccessCard errors={errors} form={form} patch={patch} settings={settings} />
      <LaunchCard errors={errors} form={form} patch={patch} settings={settings} />
      <TermsCard settings={settings} />
    </>
  );
}
