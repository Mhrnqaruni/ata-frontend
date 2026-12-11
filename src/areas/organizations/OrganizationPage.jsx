// The old /organisation address (Phase 1.61, SOT-4): it sends the teacher to their place in Settings, switching to the
// organisation first when the tab is in Personal, so links in the app, the notices and the invite page keep working.
// Area: organizations

import { useEffect, useRef } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import OrgLoading from './OrgLoading';
import { organisationTarget, redirectStep } from './orgRedirect';
import { useSpace } from './SpaceProvider';

export default function OrganizationPage() {
  const shell = useSpace();
  const navigate = useNavigate();
  const organization = shell?.organization;
  const step = redirectStep({ known: shell?.known, organization, spaceId: shell?.space?.id ?? null });
  const target = organisationTarget(organization);
  const started = useRef(false);

  // A switch asks the one way to change space, which opens the target page itself. If it can't (the organisation isn't
  // theirs any more, or they stayed on a page with changes), Account in Personal is a valid place to land.
  useEffect(() => {
    if (step !== 'switch' || started.current) return;
    started.current = true;
    shell
      .switchSpace(organization.id, { to: target })
      .then((switched) => switched || navigate(organisationTarget(null), { replace: true }))
      .catch(() => navigate(organisationTarget(null), { replace: true }));
  }, [step, shell, organization, target, navigate]);

  return step === 'go' ? <Navigate replace to={target} /> : <OrgLoading />;
}
