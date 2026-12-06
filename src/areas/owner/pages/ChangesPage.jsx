// Owner actions (/owner/changes): the record of everything the owner changed: who, what, which account, before and
// after, and why (R39). Filter by action and by kind; an account's page links here with that account chosen.
// Area: owner

import { useSearchParams } from 'react-router-dom';
import { Chip, MenuItem, Select, ToggleButton, ToggleButtonGroup } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import { changeColumns } from '../billing/ChangesTable';
import LaunchBanner from '../billing/LaunchBanner';
import { changeLabel } from '../billing/billingWords';
import { changeLink } from '../billing/links';
import { pagerFor, readPaging, withChanges } from '../billing/listState';
import OwnerTable from '../components/OwnerTable';
import { LoadError, Loading } from '../components/PageState';
import { useChanges, usePlanSettings } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

const ACTIONS = [
  'extend_trial',
  'restart_trial',
  'end_trial',
  'give_plan',
  'set_limit',
  'grant',
  'set_seats',
  'end_plan',
];
const KINDS = [
  ['all', 'All'],
  ['space', 'Accounts'],
  ['user', 'People'],
  ['plan', 'Plans'],
  ['settings', 'Settings'],
];

export default function ChangesPage() {
  usePageTitle('Owner actions');
  const [params, setParams] = useSearchParams();
  const action = params.get('action') || '';
  const kind = params.get('kind') || '';
  const target = params.get('target') || '';
  const { data, error, isLoading, isPlaceholderData, refetch } = useChanges({
    action,
    kind,
    target,
    cursor: readPaging(params).cursor,
  });
  // This answer carries no launch flag, so the banner asks the settings, which every billing page shares.
  const launched = usePlanSettings().data?.launched;
  const set = (changes) => setParams(withChanges(params, changes));
  const header = (
    <PageHeader
      subtitle="Everything the owner changed: who, what, before and after, and why. Each change keeps its reason."
      title="Owner actions"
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
  const named = data.items.find((change) => change.target_label)?.target_label;
  return (
    <>
      {header}
      <LaunchBanner launched={launched} />
      <OwnerTable
        columns={changeColumns({ account: true })}
        empty={action || kind || target ? 'No owner action matches.' : 'No owner action yet.'}
        label="Owner actions"
        pager={pagerFor(params, data, setParams)}
        refreshing={isPlaceholderData}
        rowKey={(change) => change.id}
        rowTo={changeLink}
        rows={data.items}
        toolbar={
          <>
            <Select
              className="owner-filter"
              displayEmpty
              inputProps={{ 'aria-label': 'Action' }}
              onChange={(event) => set({ action: event.target.value })}
              size="small"
              value={action}
            >
              <MenuItem value="">All actions</MenuItem>
              {ACTIONS.map((key) => (
                <MenuItem key={key} value={key}>
                  {changeLabel(key)}
                </MenuItem>
              ))}
            </Select>
            <ToggleButtonGroup
              exclusive
              onChange={(_, next) => next && set({ kind: next === 'all' ? null : next })}
              size="small"
              value={kind || 'all'}
            >
              {KINDS.map(([key, label]) => (
                <ToggleButton key={key} value={key}>
                  {label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            {target ? <Chip label={`Account: ${named || target}`} onDelete={() => set({ target: null })} /> : null}
          </>
        }
      />
    </>
  );
}
