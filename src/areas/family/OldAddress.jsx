// An address from before Phase 1.71 (design B15) leads on to today's page, and Back never lands on it again.
// Area: family

import { Navigate, useLocation } from 'react-router-dom';
import { oldAddress } from './familyPaths';

export default function OldAddress() {
  const { pathname, search } = useLocation();
  return <Navigate to={oldAddress(pathname, search) ?? '/family'} replace />;
}
