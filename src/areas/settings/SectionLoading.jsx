// What a Settings section shows while its data loads (design §4), and the banner with Retry when it can't be read.
// Area: settings

import { Alert, Button, Skeleton } from '@mui/material';
import { USAGE } from './usageWords';
import './settings.css';

/** Two skeleton rows. */
export function SectionLoading() {
  return (
    <div aria-busy="true" className="mst-set-loading">
      <Skeleton height={56} />
      <Skeleton height={56} />
    </div>
  );
}

/** A failed read: `words` is the sentence, and Retry reads it again. Nothing while the read hasn't failed. */
export function LoadError({ query, words }) {
  if (!query.error) return null;
  return (
    <Alert
      action={
        <Button color="inherit" disabled={query.isFetching} onClick={() => query.refetch()} size="small">
          {USAGE.retry}
        </Button>
      }
      severity="error"
    >
      {words}
    </Alert>
  );
}
