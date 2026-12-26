// Guards private pages: waits for the session, sends signed-out people to sign in, and somebody without the page's side to
// that side's short form (Phase 1.71). "/", typed or bookmarked, opens the parents' Home for whoever used that side last.
// Area: identity

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import { pageFor } from '../../services/pages';
import { sideHome, startsAsParent, switchPath } from '../../services/sides';

// What opened this page load: a page of ours (a new tab, a reload) isn't somebody typing the address.
const opened = () => ({ cameFrom: globalThis.document?.referrer ?? '', origin: globalThis.location?.origin ?? '' });

/** `requiredRole`: 'teacher' or 'parent', the side that the pages inside belong to; none for the two short forms. */
const ProtectedRoute = ({ children, requiredRole }) => {
  const { isAuthenticated, isAuthLoading, user } = useAuth();
  const location = useLocation();

  // A spinner while the kept sign-in is read, so nobody sees the sign-in page flash by.
  if (isAuthLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress aria-label="Loading session" />
      </Box>
    );
  }
  // The page goes along, so that signing in comes back to it.
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (requiredRole === 'teacher' && startsAsParent(user, location, opened())) {
    return <Navigate to={sideHome('parent')} replace />;
  }
  if (requiredRole && !hasMode(user, requiredRole)) {
    // An address that never was isn't a wish for the school side: the parents' own page says that we can't find it.
    if (pageFor(location.pathname).route === '*') return <Navigate to="/family/not-found" replace />;
    return <Navigate to={switchPath(requiredRole)} replace state={{ from: location }} />;
  }
  return children;
};

export default ProtectedRoute;
