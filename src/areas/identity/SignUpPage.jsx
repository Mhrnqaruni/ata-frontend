// "Are you a parent or a teacher?", after "Sign up" (design C1 of Phase 1.71's follow-up): the sign-in's card, two big answers,
// and one press opens the form. It asks on every device; only an invitation or a voucher has answered it already.
// Area: identity

import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import AuthFrame from '../../components/auth/AuthFrame';
import { preloadWhenIdle } from '../../services/preloadPages';
import { formPath } from '../../services/sides';
import { Title } from '../family/ui/parts';
import { JOIN_PATH } from '../organizations/paths';
import { keptVoucher } from '../settings/plans/voucherLink';
import useEntry from './useEntry';

const ANSWERS = [
  { side: 'parent', icon: HomeRounded, title: 'I’m a parent', hint: 'Or anyone who helps a child at home' },
  { side: 'teacher', icon: SchoolRounded, title: 'I’m a teacher', hint: 'Or anyone who works in a school' },
];

/** `ahead`: the pages to load while somebody reads. */
export default function SignUpPage({ ahead }) {
  const { ready, next, search } = useEntry();
  useEffect(() => preloadWhenIdle(ahead), [ahead]);
  if (!ready) return null;
  // Both are for people who work in a school. What the address carries goes along, or the invitation would be lost.
  if (next === JOIN_PATH || keptVoucher()) return <Navigate to={{ pathname: formPath('teacher'), search }} replace />;
  return (
    <AuthFrame shared title={<Title>Are you a parent or a teacher?</Title>}>
      <div className="mst-auth-picks">
        {ANSWERS.map(({ side, icon: Icon, title, hint }) => (
          <Link
            key={side}
            className="mst-auth-pick"
            to={{ pathname: formPath(side), search }}
            data-mst={`i-am-a-${side}`}
          >
            <span>
              <Icon aria-hidden />
            </span>
            <span>
              <b>{title}</b>
              <small>{hint}</small>
            </span>
            <ChevronRightRounded aria-hidden />
          </Link>
        ))}
      </div>
      <p className="mst-auth-quiet">
        Already have an account?{' '}
        <Link to={{ pathname: '/login', search }} data-mst="have-account">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
