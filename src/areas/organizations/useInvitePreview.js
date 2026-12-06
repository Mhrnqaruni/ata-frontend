// The invite link's preview, read once for a token (Phase 1.51, S4.4). It's a plain effect and not a cached query, so
// the token never becomes part of a query key.
// Area: organizations

import { useEffect, useState } from 'react';
import { previewInvite } from '../../services/organizationService';

/** The preview ({ organizationId, organizationName, state, expiresAt } or { notFound }), or null while it loads. */
export default function useInvitePreview(token) {
  const [read, setRead] = useState({ token: null, preview: null });
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    previewInvite(token, { signal: controller.signal })
      .then((preview) => setRead({ token, preview }))
      .catch(() => {}); // cancelled: a new token or the page going
    return () => controller.abort();
  }, [token]);
  if (!token) return { notFound: true };
  return read.token === token ? read.preview : null;
}
