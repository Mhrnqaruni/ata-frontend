// Shows the limit dialog wherever a plan refusal happens in the teacher's shell (Phase 1.53, SOT-20.2): api.js, the assistant
// and a Quick preparation open it through planLimit's store, and this mounts it once. It closes on Wait, Close or Escape.
// Area: settings

import { useSyncExternalStore } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useSpace } from '../organizations/SpaceProvider';
import { contactHref } from './contact';
import { setFewer } from './fewerHint';
import LimitDialog from './LimitDialog';
import { limitView } from './limitCopy';
import { closeLimit, currentLimit, subscribeLimit } from './planLimit';
import { usePlanMe } from './queries';

export default function LimitDialogHost() {
  const limit = useSyncExternalStore(subscribeLimit, currentLimit);
  const { user } = useAuth();
  const shell = useSpace();
  const { me } = usePlanMe();
  if (!limit) return null;
  const contact = contactHref(me?.contact);
  const view = limitView(limit, {
    orgName: shell?.space?.id ? (shell.organization?.name ?? '') : '',
    contact,
    you: user?.fullName || user?.full_name || '',
  });
  const fewer = () => {
    setFewer(limit.left); // the wizard's upload step then says how many to remove
    closeLimit();
  };
  return <LimitDialog contact={contact} onClose={closeLimit} onFewer={fewer} view={view} />;
}
