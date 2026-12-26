// The files the photo pages show: the pages of a saved photo, and addresses for files that are only on this device.
// Area: family

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';

export const NONE = [];
export const GONE = [403, 404];

export const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

async function readPages(childId, materialId, first, signal) {
  const material = await familyApi.material(childId, materialId, { signal });
  const files = first ? material.files.slice(0, 1) : material.files;
  return Promise.all(
    files.map(async (file, index) => {
      const data = await familyApi.materialFile(childId, materialId, index);
      return new File([data], file.name, { type: file.mime });
    })
  );
}

/**
 * A saved photo's pages as File objects, so they look and are sent like fresh ones; `first` reads page one only. `more`
 * are photos that were sent after it: their pages follow.
 */
export function useSavedPages(childId, materialId, { first = false, more = NONE } = {}) {
  const userId = useAuth().user?.id;
  const key = familyKeys.material(sessionGeneration(), userId, childId, materialId);
  return useQuery({
    queryKey: [...key, first ? 'first' : 'pages', ...more],
    enabled: Boolean(materialId),
    staleTime: Infinity, // a saved photo never changes
    retry: (count, failure) => !GONE.includes(failure?.response?.status) && count < 2,
    queryFn: async ({ signal }) => {
      const sets = [materialId, ...more].map((id) => readPages(childId, id, first, signal));
      return (await Promise.all(sets)).flat();
    },
  });
}

/** An address for each file, given up when the files go. Empty until they're ready. */
export function useUrls(files) {
  const [made, setMade] = useState({ files: NONE, urls: NONE });
  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setMade({ files, urls });
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);
  return made.files === files ? made.urls : NONE;
}
