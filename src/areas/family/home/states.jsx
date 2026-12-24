// What Home and the child's work show while they load, and when they couldn't (design B12).
// Area: family

import { useEffect, useState } from 'react';
import { Button, Shape, Title } from '../ui/parts';

const SLOW = 5000; // ms before the words join the shape

/** The page's own shape; after five seconds "One moment…" under it. */
export function Wait() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <Shape />
      {slow ? <p className="pa-small">One moment…</p> : null}
    </>
  );
}

export const CantShow = ({ onRetry }) => (
  <>
    <Title>We can’t show this just now</Title>
    <p className="pa-lead">Everything is safe.</p>
    <Button onClick={onRetry}>Try again</Button>
  </>
);
