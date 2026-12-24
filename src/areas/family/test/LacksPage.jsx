// What's wrong with the photos of a test on paper (Phase 1.71's follow-up, C7), before anything is marked: a page isn't
// there, it's another test's, or it can't be read. One more photo puts it right, or the parent says to go on.
// Area: family

import { InnerPage } from '../ui/Frame';
import { inSentence, isolated } from '../ui/inSentence';
import { Button, Title } from '../ui/parts';
import SentPages from './SentPages';
import TakePhotos from './TakePhotos';
import { TEST } from './testName';
import { backToTest, lacksWords } from './testWords';

export default function LacksPage({ activity, child, state, views, onPhotos }) {
  const { lacks, photos } = state.marking;
  const name = isolated(child.displayName);
  const words = lacksWords(lacks, name, inSentence(activity.title));
  // All of them go together again. Another test's photo is most likely the last one, so the new one takes its place.
  const kept = lacks.other ? photos.slice(0, -1) : photos;
  return (
    <InnerPage {...views.ready} backWords={backToTest(name)}>
      <Title tab={TEST.name}>{words.title}</Title>
      <p className="pa-lead">{words.lead}</p>
      <TakePhotos childId={child.id} onSent={(id) => onPhotos({ photos: [...kept, id] })}>
        {words.take}
      </TakePhotos>
      {/* the same photos: they aren't read again, and `anyway` keeps a "Use it anyway" from before */}
      <Button
        second
        onClick={() => onPhotos({ photos, thatsAll: !lacks.other, anyway: true })}
        data-mst="test-photos-enough"
      >
        {words.enough}
      </Button>
      {words.then ? <p className="pa-small">{words.then}</p> : null}
      <SentPages childId={child.id} photos={photos} oneMore={!lacks.other && lacks.missing.length > 0} />
    </InnerPage>
  );
}
