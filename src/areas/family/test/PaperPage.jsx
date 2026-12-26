// The test on paper (Phase 1.71's follow-up, C7), in three steps: the questions, printed or here, Kai writes, and the photos.
// The next step is always the blue one. Home leads back to this page.
// Area: family

import IosShareRounded from '@mui/icons-material/IosShareRounded';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Quiet, QuietLinks, Title } from '../ui/parts';
import LastTime from './LastTime';
import TakePhotos from './TakePhotos';
import { TEST } from './testName';
import { backToTest, writingWords } from './testWords';
import './test.css';

const Step = ({ number, title, children }) => (
  <li>
    <span className="ts-no">{number}</span>
    <div>
      <h2 className="pa-h2">{title}</h2>
      {children}
    </div>
  </li>
);

/**
 * `onPrint` opens the paper to print. `toPhotos`: the photos are next, as they are from `onPhotosNext()` on: once it's
 * printed, or the questions were shown.
 */
export default function PaperPage({ questions, child, state, views, toPhotos, onPhotosNext, onPrint, onPhotos }) {
  const name = isolated(child.displayName);
  const goOn = (open) => () => {
    onPhotosNext();
    open();
  };
  return (
    <InnerPage {...views.ready} backWords={backToTest(name)}>
      <Title tab={TEST.name}>The {TEST.word} on paper</Title>
      <LastTime state={state} views={views} />
      <ol className="ts-list ts-steps">
        <Step number={1} title={`Print the ${TEST.word}`}>
          <Button icon={IosShareRounded} second={toPhotos} onClick={goOn(onPrint)} data-mst="test-print">
            Share or print the {TEST.word}
          </Button>
          <p>No printer? {name} writes on any paper: the number, then the answer.</p>
          <Button second onClick={goOn(() => views.open('sheet'))} data-mst="test-sheet">
            Show the questions here
          </Button>
        </Step>
        <Step number={2} title={`${name} writes the answers`}>
          <p>{writingWords(questions, child)}</p>
        </Step>
        <Step number={3} title="Take a photo of every page">
          <TakePhotos
            childId={child.id}
            second={!toPhotos}
            onPick={onPhotosNext}
            onSent={(id) => onPhotos({ photos: [id] })}
          >
            Take the photos
          </TakePhotos>
        </Step>
      </ol>
      {views.closed ? null : (
        <QuietLinks>
          <Quiet onClick={() => views.open('look')} data-mst="test-look">
            The answers, for you
          </Quiet>
        </QuietLinks>
      )}
    </InnerPage>
  );
}
