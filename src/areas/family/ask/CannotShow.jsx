// In the place of a talk that couldn't be loaded.
// Area: family

import { Button } from '../ui/parts';

export default function CannotShow({ error, onRetry }) {
  const gone = error?.response?.status === 404;
  return (
    <>
      <p className="pa-lead">
        {gone ? 'We can’t find this page.' : 'We can’t show this just now. Everything is safe.'}
      </p>
      {gone ? (
        <Button second to="/family">
          Home
        </Button>
      ) : (
        <Button second onClick={onRetry}>
          Try again
        </Button>
      )}
    </>
  );
}
