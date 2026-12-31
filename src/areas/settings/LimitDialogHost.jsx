// Shows the limit dialog wherever a plan refusal happens in the teacher's shell (Phase 1.53, SOT-20.2): api.js, the assistant
// and a Quick preparation open it through planLimit's store, and this mounts it once. It closes on Close, Wait or Escape.
// Area: settings

import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { confirmLeave } from '../../services/leaving';
import { useAuth } from '../../hooks/useAuth';
import { useSpace } from '../organizations/SpaceProvider';
import { contactHref } from './contact';
import { currentPapers, hasPrepareFewer, runPrepareFewer, setFewer } from './fewerHint';
import LimitDialog from './LimitDialog';
import { limitView } from './limitCopy';
import { withPlansRow } from './limitPlans';
import { creditsRow } from './meters';
import { closeLimit, currentLimit, subscribeLimit } from './planLimit';
import { usePlanMe } from './queries';

export default function LimitDialogHost() {
  const limit = useSyncExternalStore(subscribeLimit, currentLimit);
  const { user } = useAuth();
  const shell = useSpace();
  const navigate = useNavigate();
  const { me } = usePlanMe();
  if (!limit) return null;
  const contact = contactHref(me?.contact);
  const payments = me?.payments ?? 'off';
  const copy = limitView(limit, {
    orgName: shell?.space?.id ? (shell.organization?.name ?? '') : '',
    contact,
    you: user?.fullName || user?.full_name || '',
    papers: currentPapers(),
    credits: me ? creditsRow(me) : null,
    payments,
    canPrepare: hasPrepareFewer(),
  });
  // "See plans" while payments are off, for Personal and an organisation's admins (Phase 1.67, design §3.5)
  const view = withPlansRow(copy, { payments, member: Boolean(shell?.space?.id) && !shell?.isAdmin });
  // "Grade up to N papers now" keeps the scripts that fit (`fits`, not `left`: 18 credits fit 1 script, not 18), and the upload
  // step counts down how many to remove. On the review page, "Prepare for N students now" prepares the first N waiting ones.
  const fewer = () => {
    closeLimit();
    if (limit.flow === 'prepare_all') runPrepareFewer(limit.fits ?? limit.left);
    else setFewer(limit.fits ?? limit.left);
  };
  // The page behind may hold files that aren't sent or marks that aren't saved: its guard asks first.
  const upgrade = () => {
    closeLimit();
    if (confirmLeave()) navigate('/settings/plan');
  };
  const plans = () => {
    closeLimit();
    if (confirmLeave()) navigate('/plans');
  };
  return (
    <LimitDialog
      contact={contact}
      onClose={closeLimit}
      onFewer={fewer}
      onPlans={plans}
      onUpgrade={upgrade}
      view={view}
    />
  );
}
