// The phone's own choice of camera, photos and files, opened from a button (design B3). It has no look of its own.
// Area: family

import { useRef } from 'react';

const KINDS = 'image/jpeg,image/png,application/pdf'; // so an iPhone turns its own kind of photo into JPEG

/**
 * { open, input }: `open()` asks for pages and `onPick(files)` gets them. Put `input` anywhere on the page. `kinds` says
 * what else can be chosen (addRules.js); with `camera` a phone opens its camera at once, for one photo.
 */
export function useChooser(onPick, { kinds = KINDS, camera = false } = {}) {
  const ref = useRef(null);
  const input = (
    <input
      ref={ref}
      type="file"
      hidden
      multiple={!camera}
      accept={kinds}
      capture={camera ? 'environment' : undefined}
      data-mst="photo-input"
      onChange={(event) => {
        const picked = Array.from(event.target.files || []);
        event.target.value = ''; // so the same photo can be chosen again
        if (picked.length) onPick(picked);
      }}
    />
  );
  return { open: () => ref.current?.click(), input };
}
