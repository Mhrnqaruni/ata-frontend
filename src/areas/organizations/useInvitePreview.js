// The invite link's preview, read once for a token and its inbox proof (Phase 1.51, S4.4; Phase 1.66, SOT-4.2). It's a
// plain effect and not a cached query, so neither ever becomes part of a query key.
// Area: organizations

import { useEffect, useState } from 'react';
import { previewInvite } from '../../services/organizationService';

/**
 * The preview (readPreview's shape, or { notFound }), or null while it loads. `proof` is the email's, or '' for none;
 * the preview is read again when either changes.
 */
export default function useInvitePreview(token, proof = '') {
  const [read, setRead] = useState({ token: null, proof: null, preview: null });
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    previewInvite(token, proof, { signal: controller.signal })
      .then((preview) => setRead({ token, proof, preview }))
      .catch(() => {}); // cancelled: a new token or the page going
    return () => controller.abort();
  }, [token, proof]);
  if (!token) return { notFound: true };
  return read.token === token && read.proof === proof ? read.preview : null;
}
