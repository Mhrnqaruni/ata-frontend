// An error alert for page and dialog errors that ends with the error's reference (design §3.6).
// Pass the caught error, or a message as children; pages move to it as they're touched.
// Area: platform

import { useEffect, useRef } from 'react';
import { Alert } from '@mui/material';
import ErrorReference from './ErrorReference';

/**
 * intoSight: the button that failed may stand far below the message, so each new error brings the page to it (Phase
 * 1.73). The same words twice need a new object each time: `setError({ message })`.
 */
export default function ErrorAlert({ error, reference = error?.reference, intoSight = false, children, ...props }) {
  const box = useRef(null);
  useEffect(() => {
    if (intoSight) box.current?.scrollIntoView({ block: 'center' }); // the middle: clear of the head that stays on top
  }, [intoSight, error]);
  return (
    <Alert ref={box} severity="error" {...props}>
      {children ?? error?.message}
      <ErrorReference reference={reference} />
    </Alert>
  );
}
