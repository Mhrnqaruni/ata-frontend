// /family (Phase 1.71, design B15): an old-style link goes to its new address; otherwise Home of the child used last.
// Without a child it's "Add your child".
// Area: family

import { Navigate, useLocation } from 'react-router-dom';
import { familyPath, oldLinkPath } from './familyPaths';
import AddChildPage from './home/AddChildPage';
import { useFamily } from './useFamily';

export default function FamilyStart() {
  const { search } = useLocation();
  const { child } = useFamily();
  const old = oldLinkPath(search);
  if (old) return <Navigate to={old} replace />;
  return child ? <Navigate to={familyPath(child.id)} replace /> : <AddChildPage />;
}
