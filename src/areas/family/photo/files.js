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

/** A saved photo's pages as File objects, so they look and are sent like fresh ones; `first` reads page one only. */
export function useSavedPages(childId, materialId, { first = false } = {}) {
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: [...familyKeys.material(sessionGeneration(), userId, childId, materialId), first ? 'first' : 'pages'],
    enabled: Boolean(materialId),
    staleTime: Infinity, // a saved photo never changes
    retry: (count, failure) => !GONE.includes(failure?.response?.status) && count < 2,
    queryFn: async ({ signal }) => {
      const material = await familyApi.material(childId, materialId, { signal });
      const files = first ? material.files.slice(0, 1) : material.files;
      return Promise.all(
        files.map(async (file, index) => {
          const data = await familyApi.materialFile(childId, materialId, index);
          return new File([data], file.name, { type: file.mime });
        })
      );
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
