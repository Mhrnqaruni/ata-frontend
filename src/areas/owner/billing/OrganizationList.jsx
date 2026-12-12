// The organisations with their plans (design §3.12): a searchable, filterable table of the spaces that are organisations
// (SOT-9's `GET /spaces?kind=organization`), paged by cursor. A row opens the organisation's page and its Plan section.
// Area: owner

import { useSearchParams } from 'react-router-dom';
import OwnerTable from '../components/OwnerTable';
import TableSearch from '../components/TableSearch';
import { LoadError, Loading } from '../components/PageState';
import { count } from '../format';
import { useSpaces } from '../ownerQueries';
import LaunchBanner from './LaunchBanner';
import PeopleFilters from './PeopleFilters';
import { filterQuery, hasFilters, pagerFor, readFilters, withChanges } from './listState';
import { planColumns } from './planColumns';
import { ukDay } from './ukTime';

const COLUMNS = [
  {
    key: 'name',
    label: 'Organization',
    className: 'owner-pin owner-name-cell',
    render: (row) => (
      <span className="owner-name">
        <span className="owner-name-main">{row.label}</span>
        <span className="owner-sub">{row.deleted ? 'Deleted' : `Created ${ukDay(row.created_at)}`}</span>
      </span>
    ),
  },
  ...planColumns((row) => row, { organization: true }),
  {
    key: 'members',
    label: 'Members',
    numeric: true,
    render: (row) => (row.seats ? `${count(row.members)} of ${count(row.seats)} seats` : count(row.members)),
  },
];

export default function OrganizationList() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { data, error, isLoading, isPlaceholderData, refetch } = useSpaces({
    ...filterQuery(filters, params),
    kind: 'organization',
  });
  if (isLoading || error) return error ? <LoadError error={error} retry={refetch} /> : <Loading />;
  return (
    <>
      <LaunchBanner launched={data.launched} />
      <OwnerTable
        columns={COLUMNS}
        empty={hasFilters(filters) ? 'No organization matches.' : 'No organizations yet.'}
        label="Organizations and their plans"
        pager={pagerFor(params, data, setParams)}
        refreshing={isPlaceholderData}
        rowKey={(row) => row.space_id}
        rowTo={(row) => `/owner/organizations/${encodeURIComponent(row.space_id)}`}
        rows={data.items}
        toolbar={
          <>
            <TableSearch compact placeholder="Name, PO or Stripe id" />
            <PeopleFilters filters={filters} set={(changes) => setParams(withChanges(params, changes))} />
            <span className="owner-grow" />
            {hasFilters(filters) ? <span className="owner-table-count">{count(data.total)} found</span> : null}
          </>
        }
      />
    </>
  );
}
