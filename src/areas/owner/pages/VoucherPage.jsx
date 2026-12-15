// A voucher's page (/owner/vouchers/:voucher_id; design.md §3.8–3.9): the code and its state, its actions (copy the
// code or message, email, edit, switch off or on), its facts, and its uses: who, where, when, until when (R9, Q35).
// Area: owner

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import ConfirmationModal from '../../../components/common/ConfirmationModal';
import PageHeader from '../../../components/common/PageHeader';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { SAVE_FAILED } from '../billing/billingWords';
import { lastUkDay, ukTime } from '../billing/ukTime';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { ownerError } from '../ownerApi';
import { useSwitchVoucher, useVoucher } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import EditVoucherDialog from '../vouchers/EditVoucherDialog';
import SendVoucherDialog from '../vouchers/SendVoucherDialog';
import VoucherChip from '../vouchers/VoucherChip';
import useCopy from '../vouchers/useCopy';
import {
  PAGE,
  SWITCH_OFF,
  VOUCHERS,
  endDateWords,
  forFact,
  givesFact,
  maskCode,
  readyMessage,
  usedWords,
} from '../vouchers/voucherWords';
import '../vouchers/vouchers.css';

const LIST = '/owner/vouchers';

// Who used it, where, when and until when; newest first, as the server sends them. A deleted account has no name.
const USES = [
  {
    key: 'teacher',
    label: PAGE.columns.teacher,
    className: 'owner-pin owner-name-cell',
    render: (use) =>
      use.user_id ? (
        <span className="owner-name">
          <span className="owner-name-main">{use.name || use.email}</span>
          {use.name ? <span className="owner-sub">{use.email}</span> : null}
        </span>
      ) : (
        PAGE.deleted
      ),
  },
  {
    key: 'where',
    label: PAGE.columns.where,
    className: 'owner-wrap',
    render: (use) =>
      use.personal ? (
        PAGE.personal
      ) : (
        <Link className="owner-link" to={`/owner/organizations/${encodeURIComponent(use.space_id)}`}>
          {use.space_name}
        </Link>
      ),
  },
  { key: 'used_at', label: PAGE.columns.usedOn, render: (use) => ukTime(use.used_at) },
  { key: 'given_until', label: PAGE.columns.givenUntil, render: (use) => lastUkDay(use.given_until) },
];

// A copy pill: "Copy code" swaps to "Copied" in the same place for 2 s.
function CopyPill({ label, copied, onClick }) {
  return (
    <Button
      onClick={onClick}
      size="small"
      startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />}
      variant="outlined"
    >
      <span className="owner-swap">
        <span data-on={String(!copied)}>{label}</span>
        <span data-on={String(copied)}>{PAGE.copied}</span>
      </span>
    </Button>
  );
}

function Actions({ voucher, busy, onSend, onEdit, onSwitch }) {
  const { copied, copy } = useCopy();
  return (
    <div className="owner-actions owner-voucher-pills" data-mst="owner-voucher-actions">
      <CopyPill copied={copied === 'code'} label={PAGE.copyCode} onClick={() => copy('code', voucher.code)} />
      <CopyPill
        copied={copied === 'message'}
        label={PAGE.copyMessage}
        onClick={() => copy('message', readyMessage(voucher, window.location.origin))}
      />
      {/* Only a voucher that can be used is offered for email; the state chip says why not (T12, design §3.9). */}
      {voucher.state === 'usable' ? (
        <Button onClick={onSend} size="small" variant="outlined">
          {PAGE.send}
        </Button>
      ) : null}
      <Button onClick={onEdit} size="small" variant="outlined">
        {PAGE.edit}
      </Button>
      <Button disabled={busy} onClick={onSwitch} size="small" variant="outlined">
        {voucher.on ? PAGE.switchOff : PAGE.switchOn}
      </Button>
    </div>
  );
}

function Fact({ label, children }) {
  return (
    <div className="owner-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Facts({ voucher }) {
  const { facts } = PAGE;
  return (
    <section className="owner-card owner-section owner-voucher-facts">
      <dl className="owner-fact-grid">
        <Fact label={facts.gives}>{givesFact(voucher)}</Fact>
        <Fact label={facts.for}>{forFact(voucher)}</Fact>
        <Fact label={facts.used}>{usedWords(voucher)}</Fact>
        <Fact label={facts.useBy}>{endDateWords(voucher.use_by)}</Fact>
        <Fact label={facts.made}>{ukTime(voucher.created_at)}</Fact>
        <Fact label={facts.note}>{voucher.note || '—'}</Fact>
      </dl>
    </section>
  );
}

export default function VoucherPage() {
  const { voucher_id: id } = useParams();
  const { data, error, isLoading, refetch } = useVoucher(id);
  const { showSnackbar } = useSnackbar();
  const toggle = useSwitchVoucher();
  const [open, setOpen] = useState(''); // the dialog open: 'send', 'edit' or 'off'
  const [offError, setOffError] = useState('');
  const voucher = data?.voucher;
  // The tab's title masks the code, as everything outside the page does (SOT-5.2).
  usePageTitle(voucher ? maskCode(voucher.code) : PAGE.title);
  const header = (
    <PageHeader
      backLabel={VOUCHERS.title}
      backTo={LIST}
      breadcrumbs={[{ label: VOUCHERS.title, to: LIST }, { label: voucher ? voucher.code : PAGE.title }]}
      title={voucher ? <span className="owner-voucher-title">{voucher.code}</span> : PAGE.title}
      titleAdornment={voucher ? <VoucherChip state={voucher.state} /> : null}
    />
  );
  if (isLoading || error) {
    return (
      <>
        {header}
        {error ? <LoadError error={error} retry={refetch} /> : <Loading />}
      </>
    );
  }

  // Switching on needs no confirmation; a refusal shows in a snackbar, or inside Switch off's dialog.
  async function switchTo(on) {
    try {
      await toggle.mutateAsync({ id: voucher.id, body: { on } });
      setOpen('');
    } catch (failure) {
      const text = ownerError(failure, SAVE_FAILED);
      if (on) showSnackbar(text, 'error');
      else setOffError(text);
    }
  }
  const closeOff = () => {
    setOpen('');
    setOffError('');
  };

  return (
    <>
      {header}
      <Actions
        busy={toggle.isPending}
        onEdit={() => setOpen('edit')}
        onSend={() => setOpen('send')}
        onSwitch={() => (voucher.on ? setOpen('off') : switchTo(true))}
        voucher={voucher}
      />
      <Facts voucher={voucher} />
      <section className="owner-card owner-section">
        <header className="mst-card-head owner-card-head">
          <h2>{PAGE.uses}</h2>
        </header>
        <OwnerTable
          columns={USES}
          empty={PAGE.noUses}
          label={PAGE.uses}
          rowKey={(use) => `${use.space_id}:${use.used_at}`}
          rows={data.uses}
        />
      </section>
      {open === 'send' ? (
        <SendVoucherDialog emailsCanGo={data.emails_can_go_now} onClose={() => setOpen('')} voucher={voucher} />
      ) : null}
      {open === 'edit' ? <EditVoucherDialog onClose={() => setOpen('')} voucher={voucher} /> : null}
      <ConfirmationModal
        busy={toggle.isPending}
        busyLabel={SWITCH_OFF.busy}
        confirmLabel={SWITCH_OFF.confirm}
        description={SWITCH_OFF.body(data.emails_waiting > 0)}
        destructive={false}
        error={offError}
        onClose={closeOff}
        onConfirm={() => switchTo(false)}
        open={open === 'off'}
        title={SWITCH_OFF.title(voucher.code)}
      />
    </>
  );
}
