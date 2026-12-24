// What came with a question in a talk (Phase 1.71, design B4): the photo that it names, else the first one, and how many
// there are, so that the question stays in sight. A PDF or a page that can't be read shows its words; nothing jumps.
// Area: family

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { familyApi } from '../familyApi';
import { wordFor } from './talkRules';
import { materialQuery, useAllFiles } from './useFiles';

function useObjectUrl(blob) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) return undefined;
    const address = URL.createObjectURL(blob);
    setUrl(address);
    return () => URL.revokeObjectURL(address);
  }, [blob]);
  return url;
}

/** `named`: the number of the photo that the question is about, 0 when it names none (talkRules.js, photoNamed). */
export default function TalkPhoto({ childId, materialIds, named = 0 }) {
  const { files, waiting, all } = useAllFiles(childId, materialIds);
  const it = all ? files[named - 1] : undefined; // which one is "photo 2" is known when all of them are
  const first = files.find(({ materialId }) => materialId === materialIds[0]);
  const shown = it ?? (named && waiting ? undefined : first);
  const picture = Boolean(shown?.mime?.startsWith('image/'));
  const { queryKey } = materialQuery(useAuth().user?.id, childId, shown?.materialId);
  const file = useQuery({
    queryKey: [...queryKey, 'small', ...(shown?.index ? [shown.index] : [])],
    queryFn: () => familyApi.materialFile(childId, shown.materialId, shown.index, { small: true }),
    enabled: picture,
    staleTime: Infinity,
  });
  const url = useObjectUrl(file.data);
  const count = all && files.length > 1 ? `${files.length} ${wordFor(files)}` : ''; // '' until all are known
  if (file.isError || (shown ? !picture : !waiting)) return <p className="pa-small">Your {count || wordFor(files)}</p>;
  const under = count && it ? `Photo ${named} of ${files.length}` : count;
  return (
    <>
      {url ? <img src={url} alt="Your photo" /> : <div className="pa-talk-photo" aria-hidden />}
      {under ? <p className="pa-small">{under}</p> : null}
    </>
  );
}
