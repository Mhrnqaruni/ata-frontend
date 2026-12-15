// End access (design §3.10, SOT-6.2): check pasted addresses, optionally give each a voucher by email, type the count to
// end, and see each result. ReasonDialog's look and Reason rule, in a dialog of its own because it has steps (design §2).
// Area: owner

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  TextField,
} from '@mui/material';
import { REASON, SAVE_FAILED } from '../billing/billingWords';
import { ownerError } from '../ownerApi';
import { useAccessPreview, useEndAccess } from '../ownerQueries';
import { CheckTable, ResultTable } from './AccessTables';
import {
  MAX_DAYS,
  VOUCHER_LENGTHS,
  addressesIn,
  addressesProblem,
  doneLine,
  emailsLine,
  endBody,
  endProblems,
  happensLines,
  startValues,
  teachers,
  ukToday,
  vouchersNeeded,
} from './accessRules';
import './access.css';

const CHECK_FAILED = "Couldn't check these addresses. Check the connection, then try again.";
const COUNT_CHANGED = 'Something changed since you checked. Look at the list again and type the new count.';

// "Give each a Teacher Pro voucher"'s fields: for how long, use by, and how many voucher emails can go now (red when too few).
function VoucherFields({ values, field, line }) {
  return (
    <div className="owner-access-voucher">
      <FormControl>
        <FormLabel id="owner-access-length">For how long</FormLabel>
        <RadioGroup
          aria-labelledby="owner-access-length"
          onChange={(event) => field('length').onChange(event)}
          row
          value={values.length}
        >
          {VOUCHER_LENGTHS.map((option) => (
            <FormControlLabel control={<Radio />} key={option.value} label={option.label} value={option.value} />
          ))}
        </RadioGroup>
      </FormControl>
      {values.length === 'other' ? (
        <TextField
          className="owner-access-short"
          inputProps={{ inputMode: 'numeric' }}
          label="Days"
          {...field('days', `1 to ${MAX_DAYS}.`)}
        />
      ) : null}
      <TextField
        className="owner-access-short"
        InputLabelProps={{ shrink: true }}
        label="Use by"
        type="date"
        {...field('useBy', 'After this date the code stops working.')}
      />
      {line ? (
        <p className="owner-access-emails" data-over={line.over ? 'true' : undefined}>
          {line.text}
        </p>
      ) : null}
    </div>
  );
}

// Step 2: the check's table, then, when some access would end, the voucher, the reason, what happens and the count.
function Checked({ preview, values, field, onVoucher, notice }) {
  const n = preview.will_end;
  return (
    <>
      {notice ? (
        <Alert id="owner-access-notice" severity="warning">
          {notice}
        </Alert>
      ) : null}
      <CheckTable rows={preview.rows} />
      {n ? (
        <>
          <FormControlLabel
            control={<Checkbox checked={values.voucher} onChange={(event) => onVoucher(event.target.checked)} />}
            label="Give each a Teacher Pro voucher"
          />
          {values.voucher ? (
            <VoucherFields
              field={field}
              line={emailsLine(preview.emails_can_go_now, vouchersNeeded(preview.rows))}
              values={values}
            />
          ) : null}
          <TextField
            fullWidth
            inputProps={{ maxLength: 2000 }}
            label={REASON.label}
            minRows={3}
            multiline
            required
            {...field('reason', REASON.help)}
          />
          <div className="owner-access-lines">
            {happensLines(preview.free_credits, values.voucher).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <TextField
            className="owner-access-short"
            inputProps={{ inputMode: 'numeric' }}
            label={`Type ${n} to confirm`}
            {...field('count')}
          />
        </>
      ) : (
        <p className="owner-dialog-line">Nobody on this list has access to end.</p>
      )}
    </>
  );
}

// The buttons of each step: Check; End access for N teachers (red, and not focused first); Close; Done.
function Actions({ step, n, checking, ending, onClose }) {
  if (step === 'done') {
    return (
      <Button onClick={onClose} variant="outlined">
        Done
      </Button>
    );
  }
  if (step === 'checked' && !n) {
    return (
      <Button onClick={onClose} variant="outlined">
        Close
      </Button>
    );
  }
  const end = step === 'checked';
  return (
    <>
      <Button disabled={checking || ending} onClick={onClose}>
        Cancel
      </Button>
      <Button color={end ? 'error' : 'primary'} disabled={checking || ending} type="submit" variant="contained">
        {end ? (ending ? 'Ending…' : `End access for ${teachers(n)}`) : checking ? 'Checking…' : 'Check'}
      </Button>
    </>
  );
}

// `emails`: a teacher's address, from their page, which opens the dialog already checked; `title` and `intro` name the
// teacher there (design §3.10). The table belongs to the text it was made from, so editing the addresses asks for a
// new Check.
export default function EndAccessDialog({ title = 'End access', intro, emails = '', onClose }) {
  const [today] = useState(ukToday);
  const [text, setText] = useState(emails);
  const [listProblem, setListProblem] = useState('');
  const [checked, setChecked] = useState(null); // the last check: { text, list, preview }
  const [values, setValues] = useState(() => startValues(today));
  const [touched, setTouched] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const { mutateAsync: askPreview, isPending: checking } = useAccessPreview();
  const { mutateAsync: askEnd, isPending: ending } = useEndAccess();

  // One check of the addresses in `source`, read now. The table belongs to the text it was made from.
  const check = useCallback(
    async (source) => {
      const list = addressesIn(source);
      const problem = addressesProblem(list);
      setListProblem(problem);
      setError('');
      if (problem) return;
      try {
        setChecked({ text: source, list, preview: await askPreview({ body: { emails: list } }) });
      } catch (failure) {
        setError(ownerError(failure, CHECK_FAILED));
      }
    },
    [askPreview]
  );

  // From a teacher's page their address comes filled in, and is checked at once.
  useEffect(() => {
    if (emails) check(emails);
  }, [emails, check]);

  // After a changed count, its notice comes into view (F9 G11).
  useEffect(() => {
    if (notice) document.getElementById('owner-access-notice')?.scrollIntoView({ block: 'start' });
  }, [notice]);

  const preview = checked && checked.text === text ? checked.preview : null;
  let step = preview ? 'checked' : 'who';
  if (results) step = 'done';
  // A teacher's name stays in the title only while the list is still just them (F9).
  const shownTitle = emails && addressesIn(text).join() !== addressesIn(emails).join() ? 'End access' : title;
  const problems = preview ? endProblems(values, preview, today) : {};
  const shown = (key) => (touched.all || touched[key] ? problems[key] || '' : '');
  // A field's props: its value, its problem once touched (or after a press), else its hint.
  const field = (key, help) => ({
    value: values[key],
    error: Boolean(shown(key)),
    helperText: shown(key) || help,
    onBlur: () => setTouched((now) => ({ ...now, [key]: true })),
    onChange: (event) => setValues((now) => ({ ...now, [key]: event.target.value })),
  });

  // A refusal: a changed count checks again and asks for the new count; too few emails shows how many can go now.
  async function refused(failure) {
    const data = failure?.response?.data || {};
    if (data.code === 'COUNT_CHANGED') {
      await check(checked.text);
      setValues((now) => ({ ...now, count: '' }));
      setTouched({});
      setNotice(COUNT_CHANGED);
      return;
    }
    if (data.code === 'EMAIL_LIMIT' && Number.isInteger(data.can_go)) {
      setChecked((now) => ({ ...now, preview: { ...now.preview, emails_can_go_now: data.can_go } }));
    }
    setError(ownerError(failure, SAVE_FAILED));
  }

  async function end() {
    setTouched({ all: true });
    if (Object.keys(problems).length) {
      // Once the problems show, the first takes the focus, or the red emails line comes into view (F9 G11).
      requestAnimationFrame(() => {
        const first = document.querySelector(
          '[data-mst=owner-end-access] .owner-access-emails[data-over=true], [data-mst=owner-end-access] [aria-invalid=true]'
        );
        if (first?.matches('input, textarea')) first.focus();
        else first?.scrollIntoView({ block: 'nearest' });
      });
      return;
    }
    setError('');
    setNotice('');
    try {
      setResults(await askEnd({ body: endBody(checked.list, values) }));
    } catch (failure) {
      await refused(failure);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (checking || ending) return;
    if (step === 'who') check(text);
    else if (step === 'checked' && preview.will_end) end();
  }

  return (
    <Dialog
      aria-labelledby="owner-access-title"
      fullWidth
      maxWidth="sm"
      onClose={checking || ending ? undefined : onClose}
      open
      PaperProps={{ component: 'form', noValidate: true, onSubmit: submit, 'data-mst': 'owner-end-access' }}
    >
      <DialogTitle id="owner-access-title">{shownTitle}</DialogTitle>
      <DialogContent className="owner-dialog-body" dividers>
        {intro && step !== 'done' ? <p className="owner-dialog-line">{intro}</p> : null}
        {step === 'done' ? (
          <>
            <p className="owner-dialog-line">{doneLine(results.rows)}</p>
            <ResultTable checked={checked.preview.rows} rows={results.rows} voucher={values.voucher} />
          </>
        ) : (
          <TextField
            disabled={ending}
            error={Boolean(listProblem)}
            fullWidth
            helperText={listProblem || 'One per line, or separated by commas. Up to 100.'}
            label="Teachers' email addresses"
            maxRows={6}
            minRows={3}
            multiline
            onChange={(event) => {
              setText(event.target.value);
              setListProblem('');
            }}
            value={text}
          />
        )}
        {preview && step === 'checked' ? (
          <Checked
            field={field}
            notice={notice}
            onVoucher={(on) => setValues((now) => ({ ...now, voucher: on }))}
            preview={preview}
            values={values}
          />
        ) : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Actions checking={checking} ending={ending} n={preview?.will_end ?? 0} onClose={onClose} step={step} />
      </DialogActions>
    </Dialog>
  );
}
