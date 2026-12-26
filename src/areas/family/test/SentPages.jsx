// The pages of a test on paper that we have, small, so that the parent sees which ones (Phase 1.71's follow-up, C7), and
// the empty place of one more.
// Area: family

import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import HelpRounded from '@mui/icons-material/HelpRounded';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { NONE, useUrls } from '../photo/files';
import './test.css';

const useKey = (childId) => {
  const userId = useAuth().user?.id;
  return (photo, ...more) => [...familyKeys.material(sessionGeneration(), userId, childId, photo), ...more];
};

/** One file's small picture; a PDF, or a picture that can't be shown, is a sheet. */
function Picture({ childId, photo, index, mime }) {
  const key = useKey(childId);
  const small = useQuery({
    queryKey: key(photo, 'small', index),
    queryFn: () => familyApi.materialFile(childId, photo, index, { small: true }),
    enabled: mime.startsWith('image/'),
    staleTime: Infinity, // a saved photo never changes
  });
  const [url] = useUrls(useMemo(() => (small.data ? [small.data] : NONE), [small.data]));
  return <span className="ts-shot">{url ? <img src={url} alt="" /> : <DescriptionRounded aria-hidden />}</span>;
}

/** `photos` are the ids of the saved sets of photos, each with one page or more. */
export default function SentPages({ childId, photos, oneMore }) {
  const key = useKey(childId);
  const sets = useQueries({
    queries: photos.map((photo) => ({
      queryKey: key(photo, 'about'),
      queryFn: ({ signal }) => familyApi.material(childId, photo, { signal }),
      staleTime: Infinity,
    })),
  });
  if (sets.some(({ isPending }) => isPending)) return null;
  let count = 0;
  const files = sets.flatMap(({ data }) =>
    (data?.files ?? []).map(({ mime, pages = 1 }, index) => {
      const first = count + 1;
      count += pages;
      return { photo: data.id, index, mime, words: pages > 1 ? `Pages ${first} to ${count}` : `Page ${first}` };
    })
  );
  return (
    <ul className="ts-shots">
      {files.map(({ words, ...file }) => (
        <li key={words}>
          <Picture childId={childId} {...file} />
          <span className="pa-small">{words}</span>
        </li>
      ))}
      {oneMore ? (
        <li>
          <span className="ts-shot" data-none="">
            <HelpRounded aria-hidden />
          </span>
          <span className="pa-small">Page {count + 1}</span>
        </li>
      ) : null}
    </ul>
  );
}
