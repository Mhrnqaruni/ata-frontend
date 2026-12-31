// The voucher box at the end of the plans page (Phase 1.67, design §3.2): three steps in one slim glass card, the code,
// what it gives, and done. The title labels the field; the words under it are tied to it; focus follows each step.
// Area: settings

import { useEffect, useRef } from 'react';
import {
  Button,
  CircularProgress,
  FormControlLabel,
  FormHelperText,
  Link,
  Radio,
  RadioGroup,
  TextField,
} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import BringButton from '../../space_moves/BringButton';
import { offerOf } from '../../space_moves/places';
import { useMoves } from '../../space_moves/queries';
import { LINKS } from './plansWords';
import { useVoucherBox } from './useVoucherBox';
import { answerView, doneView } from './voucherRules';
import { VOUCHER } from './voucherWords';

const TITLE = 'voucher-title';
const MESSAGE = 'voucher-message';
const CHOICE = 'voucher-choice';
// The control each step puts focus on: the field, "Use voucher" or "Use another code" (design §3.1, the header action)
const FOCUS = { 'data-voucher-focus': 'true' };

function Tile({ done = false }) {
  return (
    <span aria-hidden="true" className="mst-voucher-icon" data-tone={done ? 'ok' : 'accent'}>
      {done ? <CheckRounded /> : <ConfirmationNumberOutlined />}
    </span>
  );
}

// A button that shows its spinner while busy, keeps its width, and is never disabled (design §3.2). No focus ripple:
// focused on arrival from the email, its pulse faded the button (S1); plans.css draws MST's focus ring instead.
function BusyButton({ busy, children, ...props }) {
  return (
    <Button aria-busy={busy ? 'true' : undefined} className="mst-voucher-button" disableFocusRipple {...props}>
      <span className="mst-voucher-label" data-busy={busy ? 'true' : 'false'}>
        {children}
      </span>
      {busy ? <CircularProgress className="mst-voucher-spin" color="inherit" size={20} /> : null}
    </Button>
  );
}

// The words under the field: an error, or a neutral "not now" (design §3.2), some with a Contact us link.
function Message({ message, contact }) {
  if (!message) return null;
  const href = contact || LINKS.contact;
  return (
    <FormHelperText
      className="mst-voucher-message"
      data-mst="voucher-message"
      data-tone={message.tone}
      error={message.tone === 'error'}
      id={MESSAGE}
    >
      {message.text ?? (
        <>
          {message.before}
          <Link href={href} {...(href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            {message.link}
          </Link>
          {message.after}
        </>
      )}
    </FormHelperText>
  );
}

function CodeStep({ box, hint, contact }) {
  return (
    <div className="mst-voucher-row" data-step="code">
      <Tile />
      <div className="mst-voucher-head">
        <h2 className="mst-card-title" id={TITLE}>
          {VOUCHER.title}
        </h2>
        {hint ? <p className="mst-voucher-hint">{hint}</p> : null}
      </div>
      <form
        className="mst-voucher-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          box.check();
        }}
      >
        <TextField
          className="mst-voucher-field"
          error={box.message?.tone === 'error'}
          inputProps={{
            ...FOCUS,
            'aria-describedby': box.message ? MESSAGE : undefined,
            'aria-labelledby': TITLE,
            autoCapitalize: 'characters',
            autoComplete: 'off',
            'data-mst': 'voucher-code',
            spellCheck: false,
          }}
          onChange={(event) => box.setCode(event.target.value)}
          placeholder={VOUCHER.placeholder}
          value={box.code}
        />
        <BusyButton
          busy={box.busy}
          data-mst="voucher-check"
          type="submit"
          variant={box.code ? 'contained' : 'outlined'}
        >
          {VOUCHER.check}
        </BusyButton>
        <Message contact={contact} message={box.message} />
      </form>
    </div>
  );
}

function AnswerStep({ box }) {
  const view = answerView(box.answer);
  return (
    <div className="mst-voucher-row" data-step="answer">
      <Tile />
      <div className="mst-voucher-main">
        <h2 className="mst-card-title" id={TITLE}>
          {view.title}
        </h2>
        {view.lines.map((line) => (
          <p className="mst-voucher-line" key={line}>
            {line}
          </p>
        ))}
        {view.choices.length ? (
          <div className="mst-voucher-choice">
            <p className="mst-voucher-line" id={CHOICE}>
              {VOUCHER.useFor}
            </p>
            <RadioGroup
              aria-labelledby={CHOICE}
              onChange={(event) => box.choose(event.target.value)}
              value={box.answer.spaceId ?? ''}
            >
              {view.choices.map((target) => (
                <FormControlLabel control={<Radio />} key={target.spaceId} label={target.name} value={target.spaceId} />
              ))}
            </RadioGroup>
          </div>
        ) : null}
        <div className="mst-voucher-buttons">
          <BusyButton {...FOCUS} busy={box.busy} data-mst="voucher-use" onClick={box.use} variant="contained">
            {VOUCHER.use}
          </BusyButton>
          <Button data-mst="voucher-cancel" onClick={box.cancel} variant="text">
            {VOUCHER.cancel}
          </Button>
        </div>
      </div>
    </div>
  );
}

// `bring`: the organisation has its plan now, and the teacher's work is still in Personal, so that is the next press.
function DoneStep({ box, inOrganisation, bring }) {
  const view = doneView(box.result, { inOrganisation });
  const another = (props) => (
    <Button data-mst="voucher-another" disableFocusRipple onClick={box.another} variant="text" {...props}>
      {VOUCHER.another}
    </Button>
  );
  return (
    <div className="mst-voucher-row" data-step="done" role="status">
      <Tile done />
      <div className="mst-voucher-main">
        <h2 className="mst-card-title" id={TITLE}>
          {view.title}
        </h2>
        {view.line ? <p className="mst-voucher-line">{view.line}</p> : null}
        {bring ? (
          <div className="mst-voucher-buttons">
            <BringButton {...FOCUS} className="mst-voucher-button" disableFocusRipple variant="contained" />
            {another()}
          </div>
        ) : (
          another({ ...FOCUS, className: 'mst-voucher-another' })
        )}
      </div>
    </div>
  );
}

/**
 * `hint` is voucherRules.hintFor's; `contact` the support link (or ''); `org` the tab's organisation's name ('' in
 * Personal); `personalId` the Personal space's id; `inOrganisation` whether the tab is in an organisation's space;
 * `linkCode` a code from an email's link; `onStep(step)` hears the step ('code', 'answer' or 'done') as it changes.
 */
export default function VoucherBox({ hint, contact, org, personalId, inOrganisation, linkCode, onStep }) {
  const box = useVoucherBox({ org, personalId, linkCode });
  const offer = offerOf(useMoves().data);
  const card = useRef(null);
  // After each step: focus its control without scrolling, then bring the whole card into view, so an answer that grows
  // the card never ends past the screen's edge; when it's already in view, nothing moves (design §3.2, G4).
  useEffect(() => {
    if (!box.focusTick) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    card.current?.querySelector('[data-voucher-focus]')?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [box.focusTick]);
  // The page shows its header's "Use a voucher" only at the first step (design §3.1, M2).
  useEffect(() => {
    onStep?.(box.step);
  }, [box.step, onStep]);

  let step = <CodeStep box={box} contact={contact} hint={hint} />;
  if (box.step === 'answer') step = <AnswerStep box={box} />;
  if (box.step === 'done') {
    const bring = offer?.kind === 'bring' && box.result.kind === 'organization';
    step = <DoneStep box={box} bring={bring} inOrganisation={inOrganisation} />;
  }
  return (
    <section
      aria-labelledby={TITLE}
      className="mst-g1 mst-rim mst-voucher"
      data-mst="plans-voucher"
      id="voucher"
      ref={card}
    >
      {step}
    </section>
  );
}
