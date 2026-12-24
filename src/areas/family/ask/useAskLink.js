// The way from a page into a talk about it (Phase 1.71's follow-up, D79): the question is sent on arrival, with all its
// files, and the talk's arrow leads back to this page, at its place.
// Area: family

import { useLocation } from 'react-router-dom';
import { familyPath } from '../familyPaths';

/** (ask, materialIds) => { to, state } for a link or a button. Without a question the talk opens with an empty field. */
export default function useAskLink(childId) {
  const { pathname, search, state } = useLocation();
  return (ask = '', materialIds = []) => ({
    to: familyPath(childId, 'ask'),
    state: { ask, materialIds, back: pathname + search, listBelow: true, from: state?.from },
  });
}
