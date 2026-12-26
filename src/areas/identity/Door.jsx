// /login/parent and /login/school open nothing of their own: they lead to the one sign-in with all that the address carried.
// Emails sent long ago name them, and so do the forms' "I have an account" (services/sides.js, signInAs).
// Area: identity

import { Navigate, useLocation } from 'react-router-dom';
import { throughDoor } from '../../services/sides';

export default function Door({ side }) {
  const { search, hash, state } = useLocation();
  const on = throughDoor(side, search);
  return <Navigate to={{ pathname: '/login', search: on.search, hash }} state={{ ...state, side: on.side }} replace />;
}
