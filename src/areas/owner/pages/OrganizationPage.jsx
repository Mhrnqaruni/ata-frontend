// One organisation (/owner/organizations/:space_id): who it is, its admins, and the Plan section where the owner reads
// its plan, seats, use and limits and acts on them (design §3.12, R38, R39).
// Area: owner

import { Link, useParams } from 'react-router-dom';
import PageHeader from '../../../components/common/PageHeader';
import PlanSection from '../billing/PlanSection';
import { ukDay } from '../billing/ukTime';
import { Tag } from '../components/Chips';
import { LoadError, Loading } from '../components/PageState';
import { useSpace } from '../ownerQueries';
import usePageTitle from '../usePageTitle';

function Admins({ admins }) {
  if (!admins?.length) return null;
  return (
    <span>
      {admins.length === 1 ? 'Admin' : 'Admins'}:{' '}
      {admins.map((admin, index) => (
        <span key={admin.user_id}>
          {index ? ', ' : ''}
          <Link className="owner-link" to={`/owner/users/${admin.user_id}`}>
            {admin.name || admin.email}
          </Link>
        </span>
      ))}
    </span>
  );
}

export default function OrganizationPage() {
  const { space_id: id } = useParams();
  const { data, error, isLoading, refetch } = useSpace(id);
  const space = data?.space;
  const name = space ? space.label : 'Organization';
  usePageTitle(name);
  const back = '/owner/organizations';
  if (isLoading || error) {
    return (
      <>
        <PageHeader backLabel="Organizations" backTo={back} title={name} />
        {error ? <LoadError error={error} retry={refetch} /> : <Loading />}
      </>
    );
  }
  return (
    <>
      <PageHeader
        backLabel="Organizations"
        backTo={back}
        breadcrumbs={[{ label: 'Organizations', to: back }, { label: name }]}
        subtitle={space.kind === 'organization' ? 'Organization' : 'Personal space'}
        title={name}
        titleAdornment={space.deleted_at ? <Tag>Deleted {ukDay(space.deleted_at)}</Tag> : null}
      />
      <p className="owner-facts">
        <span>Created {ukDay(space.created_at)}</span>
        <span>
          {space.members} {space.members === 1 ? 'member' : 'members'}
        </span>
        <span>
          {space.invites_waiting} {space.invites_waiting === 1 ? 'invitation' : 'invitations'} waiting
        </span>
        <Admins admins={space.admins} />
      </p>
      <PlanSection detail={data} />
    </>
  );
}
