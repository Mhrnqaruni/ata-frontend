// Vouchers (/owner/vouchers; design.md §3.6, SOT-5.4): the owner's vouchers, newest first, each with its code to copy,
// what it gives, its uses, use-by date, state and day made. End access's own show with the switch (QA Q91).
// Area: owner

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, FormControlLabel, Switch } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import EmptyState from '../../../components/common/EmptyState';
import PageHeader from '../../../components/common/PageHeader';
import EndAccessDialog from '../access/EndAccessDialog';
import { pagerFor, readPaging, withChanges } from '../billing/listState';
import { ukDay } from '../billing/ukTime';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import TableSearch from '../components/TableSearch';
import { useVouchers } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import CopyCodeButton from '../vouchers/CopyCodeButton';
import NewVoucherDialog from '../vouchers/NewVoucherDialog';
import VoucherChip from '../vouchers/VoucherChip';
import { VOUCHERS, forLine, givesLine, endDateWords, usedWords } from '../vouchers/voucherWords';
import '../vouchers/vouchers.css';

const { columns } = VOUCHERS;
const COLUMNS = [
  {
    key: 'code',
    label: columns.code,
    className: 'owner-pin owner-name-cell',
    render: (voucher) => (
      <span className="owner-name">
        <span className="owner-voucher-code-row">
          <span className="owner-voucher-code">{voucher.code}</span>
          <CopyCodeButton code={voucher.code} />
        </span>
        {voucher.note ? (
          <span className="owner-sub" title={voucher.note}>
            {voucher.note}
          </span>
        ) : null}
      </span>
    ),
  },
  {
    key: 'gives',
    label: columns.gives,
    className: 'owner-wrap',
    render: (voucher) => (
      <span className="owner-voucher-lines">
        <span>{givesLine(voucher)}</span>
        <span className="owner-sub">{forLine(voucher)}</span>
      </span>
    ),
  },
  { key: 'used', label: columns.used, numeric: true, render: usedWords },
  { key: 'use_by', label: columns.useBy, render: (voucher) => endDateWords(voucher.use_by) },
  { key: 'state', label: columns.state, render: (voucher) => <VoucherChip state={voucher.state} /> },
  { key: 'made', label: columns.made, render: (voucher) => ukDay(voucher.created_at) },
];

export default function VouchersPage() {
  usePageTitle(VOUCHERS.title);
  const [params, setParams] = useSearchParams();
  const [making, setMaking] = useState(false);
  const [ending, setEnding] = useState(false);
  const q = params.get('q') || '';
  // The switch is in the address, so Back keeps it; on, the list has End access's vouchers too.
  const all = params.get('origin') === 'all';
  const { cursor } = readPaging(params);
  const { data, error, isLoading, isPlaceholderData, refetch } = useVouchers({
    origin: all ? 'all' : undefined,
    q,
    cursor,
  });

  const newVoucher = (variant) => (
    <Button onClick={() => setMaking(true)} startIcon={<AddRounded />} variant={variant}>
      {VOUCHERS.make}
    </Button>
  );
  // End access (S5.3, design §3.6): outlined, before New voucher; its dialog opens empty, for pasted addresses.
  const header = (
    <PageHeader
      actions={
        <>
          <Button onClick={() => setEnding(true)} variant="outlined">
            End access
          </Button>
          {newVoucher('contained')}
        </>
      }
      subtitle={VOUCHERS.subtitle}
      title={VOUCHERS.title}
    />
  );
  const dialog = (
    <>
      {making ? <NewVoucherDialog onClose={() => setMaking(false)} /> : null}
      {ending ? <EndAccessDialog onClose={() => setEnding(false)} /> : null}
    </>
  );
  if (isLoading || error) {
    return (
      <>
        {header}
        {error ? <LoadError error={error} retry={refetch} /> : <Loading />}
        {dialog}
      </>
    );
  }

  const nothingYet = !data.items.length && !q && !all && !cursor;
  return (
    <>
      {header}
      {nothingYet ? (
        <EmptyState action={newVoucher('outlined')} icon={<ConfirmationNumberOutlined />} title={VOUCHERS.emptyTitle}>
          {VOUCHERS.emptyText}
        </EmptyState>
      ) : (
        <OwnerTable
          columns={COLUMNS}
          empty={q ? VOUCHERS.noMatch : VOUCHERS.none}
          label={VOUCHERS.title}
          pager={pagerFor(params, data, setParams)}
          refreshing={isPlaceholderData}
          rowKey={(voucher) => voucher.id}
          rowTo={(voucher) => `/owner/vouchers/${encodeURIComponent(voucher.id)}`}
          rows={data.items}
          toolbar={
            <>
              <TableSearch placeholder={VOUCHERS.search} />
              <FormControlLabel
                className="owner-voucher-switch"
                control={
                  <Switch
                    checked={all}
                    onChange={(event) =>
                      setParams(withChanges(params, { origin: event.target.checked ? 'all' : null }))
                    }
                  />
                }
                label={VOUCHERS.showEndAccess}
              />
            </>
          }
        />
      )}
      {dialog}
    </>
  );
}
