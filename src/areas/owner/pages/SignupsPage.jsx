// Sign-ups to check (/owner/signups): sign-ups that tripped a check (the same email written differently, a throwaway
// domain, many from one network), with End trial on each row (R9). Nothing is refused automatically: the owner looks.
// Area: owner

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Tooltip } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import ActionDialog from '../billing/ActionDialog';
import LaunchBanner from '../billing/LaunchBanner';
import PlanStatus from '../billing/PlanStatus';
import { actionOf } from '../billing/actionRules';
import { DORMANT, FLAG_WORDS } from '../billing/billingWords';
import { pagerFor, readPaging } from '../billing/listState';
import { ukTime } from '../billing/ukTime';
import { Tag } from '../components/Chips';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { count } from '../format';
import { useSignups } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

// End trial for one row: only on a trial. Before launch there is no status yet, so the button shows, off, and says why.
function EndTrial({ row, launched, onEnd }) {
  if (launched && (row.status !== 'trial' || !row.space_id)) return null;
  const why = launched ? '' : DORMANT.title;
  return (
    <Tooltip title={why}>
      <span>
        <Button
          disabled={Boolean(why)}
          onClick={(event) => {
            event.preventDefault(); // the row opens the account; this button doesn't
            onEnd(row);
          }}
          size="small"
          variant="outlined"
        >
          End trial
        </Button>
      </span>
    </Tooltip>
  );
}

export default function SignupsPage() {
  usePageTitle('Sign-ups to check');
  const [params, setParams] = useSearchParams();
  const [ending, setEnding] = useState(null);
  const { data, error, isLoading, isPlaceholderData, refetch } = useSignups({
    flagged: 1,
    cursor: readPaging(params).cursor,
  });
  const header = (
    <PageHeader
      subtitle="Sign-ups that tripped a check. Nothing is refused automatically: look, then end a trial if it's abuse."
      title="Sign-ups to check"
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
  const columns = [
    {
      key: 'email',
      label: 'Email',
      className: 'owner-pin owner-name-cell',
      render: (row) => (
        <span className="owner-name">
          <span className="owner-name-main">{row.email}</span>
          {row.name ? <span className="owner-sub">{row.name}</span> : null}
        </span>
      ),
    },
    {
      key: 'why',
      label: 'Why',
      className: 'owner-wrap',
      render: (row) => (
        <span className="owner-fact-plan">
          {row.why.map((flag) => (
            <Tag key={flag}>{FLAG_WORDS[flag] || flag}</Tag>
          ))}
        </span>
      ),
    },
    { key: 'at', label: 'Signed up (UK time)', render: (row) => ukTime(row.signed_up_at) },
    { key: 'trial', label: 'Status', render: (row) => <PlanStatus status={row.status} /> },
    {
      key: 'end',
      label: '',
      render: (row) => <EndTrial launched={data.launched} onEnd={setEnding} row={row} />,
    },
  ];
  return (
    <>
      {header}
      <LaunchBanner launched={data.launched} />
      <OwnerTable
        columns={columns}
        empty="No sign-up needs a look."
        label="Sign-ups to check"
        pager={pagerFor(params, data, setParams)}
        refreshing={isPlaceholderData}
        rowKey={(row) => row.user_id}
        rowTo={(row) => `/owner/users/${row.user_id}`}
        rows={data.items}
        toolbar={<span className="owner-table-count">{count(data.total)} to check</span>}
      />
      {ending ? (
        <ActionDialog
          kind="personal"
          label={ending.name || ending.email}
          members={[]}
          onClose={() => setEnding(null)}
          spaceId={ending.space_id}
          spec={{
            ...actionOf('end_trial'),
            note: `The trial of ${ending.email} ends now, and the teacher moves to Teacher Free.`,
          }}
        />
      ) : null}
    </>
  );
}
