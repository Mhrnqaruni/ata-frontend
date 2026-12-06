// Plan settings (design §0, §3.12): the settings that belong to no one plan and save without a plan version. The
// launch and early-access cards are in LaunchFields; this has the support contact, the trials and the credits.
// Area: owner

import { Alert, OutlinedInput, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import LabeledField from '../../../components/auth/LabeledField';
import FormSection from './FormSection';
import { UNITS } from './billingWords';
import { EarlyAccessCard, LaunchCard } from './LaunchFields';
import { creditRows, otherSettings } from './settingsRules';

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

export default function SettingsForm({ settings, form, errors, onChange }) {
  const patch = (changes) => onChange({ ...form, ...changes });
  const cell = (group) => (key, value) => onChange({ ...form, [group]: { ...form[group], [key]: value } });
  const missing = settings?.support_contact_missing;
  return (
    <>
      <LaunchCard errors={errors} form={form} patch={patch} settings={settings} />
      <EarlyAccessCard errors={errors} form={form} patch={patch} settings={settings} />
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
      <FormSection id="trials" title="Trials">
        <div className="owner-form-row" data-cols="2">
          <LabeledField
            error={Boolean(errors.trialPersonal)}
            helperText={errors.trialPersonal || 'Days a new teacher has full Pro.'}
            id="trial-personal"
            inputProps={NUMERIC}
            label="Teacher trial (days)"
            onChange={(event) => patch({ trialPersonal: event.target.value })}
            value={form.trialPersonal}
          />
          <LabeledField
            error={Boolean(errors.trialOrg)}
            helperText={errors.trialOrg || 'Days a new organization has full use. 0 means none.'}
            id="trial-org"
            inputProps={NUMERIC}
            label="Organization trial (days)"
            onChange={(event) => patch({ trialOrg: event.target.value })}
            value={form.trialOrg}
          />
        </div>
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
      </FormSection>
      <FormSection id="free" title="Teacher Free">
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
      </FormSection>
      <FormSection id="signups" title="Sign-up checks">
        <div className="owner-form-row" data-cols="2">
          <LabeledField
            error={Boolean(errors.domains)}
            helperText={
              errors.domains ||
              'Sign-ups from these domains get no trial and start on Free. One a line, or separated by commas.'
            }
            id="blocked-domains"
            label="Blocked email domains"
            minRows={4}
            multiline
            onChange={(event) => patch({ domains: event.target.value })}
            placeholder="mailinator.com"
            value={form.domains}
          />
        </div>
      </FormSection>
      <FormSection id="credits" title="Credits and pages">
        <UnitTable
          errorKeyPrefix="credits"
          errors={errors}
          head="Credits"
          label="Credits per action"
          onCell={cell('credits')}
          placeholder="0"
          rows={creditRows(settings)}
          values={form.credits}
        />
        <p className="owner-form-hint">
          {firstProblem(errors, 'credits') ||
            'Credits are a steady number for each kind of action, not tied to AI prices.'}
        </p>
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
      </FormSection>
      <TermsCard settings={settings} />
    </>
  );
}
