// What came with a question in a talk (Phase 1.71, design B4): the photo that it names, else the first one, and how many
// there are, so that the question stays in sight. A PDF or a page that can't be read shows its words; nothing jumps.
// Area: family

import { wordFor } from './talkRules';
import { useAllFiles, useSmallPicture } from './useFiles';

/** `named`: the number of the photo that the question is about, 0 when it names none (talkRules.js, photoNamed). */
export default function TalkPhoto({ childId, materialIds, named = 0 }) {
  const { files, waiting, all } = useAllFiles(childId, materialIds);
  const it = all ? files[named - 1] : undefined; // which one is "photo 2" is known when all of them are
  const first = files.find(({ materialId }) => materialId === materialIds[0]);
  const shown = it ?? (named && waiting ? undefined : first);
  const isPicture = Boolean(shown?.mime?.startsWith('image/'));
  const { url, isLost } = useSmallPicture(childId, isPicture ? shown : null);
  const count = all && files.length > 1 ? `${files.length} ${wordFor(files)}` : ''; // '' until all are known
  if (isLost || (shown ? !isPicture : !waiting)) return <p className="pa-small">Your {count || wordFor(files)}</p>;
  const under = count && it ? `Photo ${named} of ${files.length}` : count;
  return (
    <>
      {url ? <img src={url} alt="Your photo" /> : <div className="pa-talk-photo" aria-hidden />}
      {under ? <p className="pa-small">{under}</p> : null}
    </>
  );
}
