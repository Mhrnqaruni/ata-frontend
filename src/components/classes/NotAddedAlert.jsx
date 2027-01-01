// The red box of the Create a class and Add students windows when nothing was added (Phase 1.73, design part 6):
// what happened first, then why and what helps.
// Area: academics

import { Alert } from '@mui/material';
import ErrorReference from '../common/ErrorReference';

/** @param {{ why: { words: string, reference?: string } | null }} props - from notAdded(), or null for no box */
export default function NotAddedAlert({ why }) {
  if (!why) return null;
  return (
    <Alert className="mst-roster-error" severity="error">
      <strong>The students weren&apos;t added.</strong> {why.words}
      <ErrorReference reference={why.reference} />
    </Alert>
  );
}
