// The plans page, /plans (Phase 1.67, design §3.1 and §4): your plan and its end in one sentence, the three plans in the
// website's words with no prices, what every plan includes, and the voucher box. Any signed-in teacher, in any space.
// Area: settings

import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Skeleton } from '@mui/material';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import PageHeader from '../../../components/common/PageHeader';
import { useSpace } from '../../organizations/SpaceProvider';
import { classesIn } from '../../space_moves/places';
import { useMoves } from '../../space_moves/queries';
import { contactHref } from '../contact';
import { useCatalogue, usePlanMe } from '../queries';
import { LoadError } from '../SectionLoading';
import PlanIncludes from './PlanIncludes';
import PlanTiles, { TilesLoading } from './PlanTiles';
import { plansView } from './plansView';
import { PLANS } from './plansWords';
import VoucherBox from './VoucherBox';
import { clearVoucher, codeFromFragment, keptVoucher } from './voucherLink';
import { hintFor } from './voucherRules';
import { VOUCHER } from './voucherWords';
import './plans.css';

// Brings the voucher box into view (instantly with reduced motion) and, unless asked not to, focuses its current step:
// the field, or the first button of a check's answer or a result (design §3.1: the header action, #voucher, the link).
function toVoucherBox({ focus = true } = {}) {
  const box = document.getElementById('voucher');
  if (!box) return;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  box.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  if (focus) box.querySelector('[data-voucher-focus]')?.focus({ preventScroll: true });
}

// The code from an email's link, kept at start-up (voucherLink.js), or still in the address when storage was off.
const linkCodeNow = () => keptVoucher() || codeFromFragment(window.location.hash);

// Taken once, after the first render (so a repeated render reads the same code): the box checks it, and coming back to
// the page later doesn't check it again.
function forgetLinkCode() {
  clearVoucher();
  if (window.location.hash.startsWith('#voucher=')) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
}

export default function PlansPage() {
  const shell = useSpace();
  const { hash } = useLocation();
  const [linkCode] = useState(linkCodeNow);
  const [boxStep, setBoxStep] = useState('code');
  const { query } = usePlanMe();
  const personal = useCatalogue('personal');
  const organization = useCatalogue('organization');
  const reads = [query, personal, organization];
  const moves = useMoves();
  const classes = classesIn(moves.data);
  const ready = !moves.isLoading && reads.every((read) => read.data !== undefined);
  const failed = reads.filter((read) => read.error);
  const space = { id: shell?.space?.id ?? null, name: shell?.space?.name ?? '', admin: Boolean(shell?.isAdmin) };
  const view = ready
    ? plansView({ me: query.data, personal: personal.data, organization: organization.data, space, classes })
    : null;
  // The box works even when the catalogue can't load (design §4); before launch there's none.
  const showBox = query.data ? query.data.launched !== false : Boolean(query.error);
  // One banner for any read that failed; Retry reads again only what failed.
  const retry = {
    error: failed[0]?.error ?? null,
    isFetching: failed.some((read) => read.isFetching),
    refetch: () => failed.forEach((read) => read.refetch()),
  };

  useEffect(() => {
    if (linkCode) forgetLinkCode();
  }, [linkCode]);
  // #voucher (Settings' "Use a voucher") focuses the field; a link's code is checked, then "Use voucher" has focus.
  useEffect(() => {
    if (showBox && (linkCode || hash === '#voucher')) toVoucherBox({ focus: !linkCode });
  }, [showBox, linkCode, hash]);

  // Outlined, or contained for a paused organisation's admins, where it's the page's main action (plansView, K2). Only
  // while the box is at its first step: once it shows an answer or a result, its own buttons are the action (M2).
  const action =
    view?.voucherAction && boxStep === 'code' ? (
      <Button
        data-mst="plans-use-voucher"
        onClick={() => toVoucherBox()}
        startIcon={<ConfirmationNumberOutlined />}
        variant={view.voucherAction}
      >
        {VOUCHER.action}
      </Button>
    ) : null;

  return (
    <div className="mst-plans" data-mst="plans-page">
      <PageHeader
        actions={action}
        title={PLANS.title}
        subtitle={view ? view.subtitle : failed.length ? null : <Skeleton component="span" width="min(560px, 80%)" />}
      />
      <div className="mst-plans-body">
        {!view && failed.length ? <LoadError query={retry} words={PLANS.loadFailed} /> : null}
        {view ? (
          <PlanTiles cards={view.cards} contact={contactHref(query.data?.contact)} onVoucher={() => toVoucherBox()} />
        ) : failed.length ? null : (
          <TilesLoading />
        )}
        <PlanIncludes />
        {showBox ? (
          <VoucherBox
            contact={contactHref(query.data?.contact)}
            hint={hintFor(space, classes)}
            inOrganisation={Boolean(space.id)}
            linkCode={linkCode}
            onStep={setBoxStep}
            org={shell?.organization?.name ?? ''}
            personalId={shell?.personalId ?? null}
          />
        ) : null}
      </div>
    </div>
  );
}
