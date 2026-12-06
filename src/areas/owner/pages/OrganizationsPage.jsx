// Organizations (/owner/organizations): the organizations with their plans, then AI use by organization (§3.10).
// The AI table has two groups, each by cost: teacher workspaces, then each parent; a row opens its page.
// Area: owner

import { useNavigate } from 'react-router-dom';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import PageHeader from '../../../components/common/PageHeader';
import OrganizationList from '../billing/OrganizationList';
import DataNote from '../components/DataNote';
import { LoadError, Loading } from '../components/PageState';
import RangeMenu from '../components/RangeMenu';
import { cost, count, percent, tokens } from '../format';
import { useOrganizations } from '../ownerQueries';
import usePageTitle from '../usePageTitle';
import useRange from '../useRange';

// One row of the AI table. It stays a row click, as OwnerTable's rows are; the chevron says it opens a page, and a row
// that opens nothing keeps its cell, empty, so the columns line up (D30).
function Row({ row, members, open }) {
  return (
    <tr className={open ? 'owner-where-link' : undefined} onClick={open || undefined}>
      <td>
        <span className="owner-name">
          <span className="owner-name-main">{row.label}</span>
          {members ? <span className="owner-sub">{members}</span> : null}
        </span>
      </td>
      <td>{count(row.members)}</td>
      <td>{count(row.tasks)}</td>
      <td>{tokens(row.tokens)}</td>
      <td>{cost(row.cost_usd)}</td>
      <td>{percent(row.share)}</td>
      <td className="owner-where-chevron">{open ? <ChevronRightRounded aria-hidden="true" /> : null}</td>
    </tr>
  );
}

// The AI table: teacher workspaces, then each parent. It loads, and fails, on its own, so the plans above stay.
function AiByOrganization({ range }) {
  const navigate = useNavigate();
  const { data, error, isLoading, isPlaceholderData, refetch } = useOrganizations(range.query);
  if (isLoading || error) return error ? <LoadError error={error} retry={refetch} /> : <Loading />;
  // A teacher's workspace opens the teacher; an organization's opens its own page, with its plan.
  const opener = (row) => {
    if (row.owner_user_id) return () => navigate(range.linkTo(`/owner/users/${row.owner_user_id}`));
    return row.key && !row.key.startsWith('parent:')
      ? () => navigate(`/owner/organizations/${encodeURIComponent(row.key)}`)
      : null;
  };
  const teachers = (n) => `${count(n)} ${n === 1 ? 'teacher' : 'teachers'}`;
  return (
    <>
      <DataNote completeFrom={data.complete_from} start={range.start} />
      <section className="owner-card" data-refreshing={isPlaceholderData ? 'true' : undefined}>
        {data.workspaces.length || data.parents.length ? (
          <table className="owner-where-table owner-org-table">
            <thead>
              <tr>
                <th scope="col">Organization</th>
                <th scope="col">Members</th>
                <th scope="col">AI tasks</th>
                <th scope="col">Tokens</th>
                <th scope="col">Estimated cost</th>
                <th scope="col">Share</th>
                <th aria-label="Open" className="owner-where-chevron" scope="col" />
              </tr>
            </thead>
            <tbody>
              <tr className="owner-org-group">
                <th colSpan={7} scope="rowgroup">
                  Teacher workspaces
                </th>
              </tr>
              {data.workspaces.map((row) => (
                <Row
                  key={row.key || 'none'}
                  members={row.key ? teachers(row.members) : null}
                  open={opener(row)}
                  row={row}
                />
              ))}
              <tr className="owner-org-group">
                <th scope="rowgroup">All parents with AI use</th>
                <td>{count(data.all_parents.members)}</td>
                <td>{count(data.all_parents.tasks)}</td>
                <td>{tokens(data.all_parents.tokens)}</td>
                <td>{cost(data.all_parents.cost_usd)}</td>
                <td>{percent(data.all_parents.share)}</td>
                <td />
              </tr>
              {data.parents.map((row) => (
                <Row key={row.key} open={opener(row)} row={row} />
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mst-panel-empty">No AI use {range.during}.</p>
        )}
      </section>
    </>
  );
}

export default function OrganizationsPage() {
  usePageTitle('Organizations');
  const range = useRange();
  return (
    <>
      <PageHeader
        actions={<RangeMenu />}
        subtitle="Each organization's plan, then its AI use. A teacher's own workspace and each parent count as a group too."
        title="Organizations"
      />
      <h2 className="owner-section-title">Plans</h2>
      <OrganizationList />
      <h2 className="owner-section-title">AI use {range.during}</h2>
      <AiByOrganization range={range} />
    </>
  );
}
