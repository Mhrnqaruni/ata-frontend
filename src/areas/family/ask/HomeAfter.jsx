// Under the newest answer of a talk from Home (Phase 1.71, design B4; follow-up 2, K14): the button that makes the quiz or the
// test she asked for, and with a photo in the talk the camera for the pages that are done; else nothing.
// Area: family

import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { familyPath } from '../familyPaths';
import { theirs } from '../familyWords';
import { hold } from '../photo/inHand';
import { TEST } from '../test/testName';
import { isolated } from '../ui/inSentence';
import { Button, Message, Quiet, QuietLinks } from '../ui/parts';
import useMakeIt from './useMakeIt';

/** `text` is her question, `parts` the answer's (answerParts), and `photos` are all of the talk. */
export default function HomeAfter({ child, text, parts: { practise, wants, isAbout }, photos }) {
  const navigate = useNavigate();
  const making = useMakeIt({ child, topic: practise, photos, typed: text });
  const camera = useRef(null);
  const name = isolated(child.displayName);
  return (
    <>
      {making.problem ? <Message>{making.problem}</Message> : null}
      {wants === 'test' ? (
        <Button onClick={making.makeTest} data-mst="talk-test">
          Make a {TEST.word} about this
        </Button>
      ) : null}
      {wants === 'quiz' ? (
        <Button busy={making.busy} onClick={making.makeQuiz} data-mst="talk-practise">
          Practise this with {name}
        </Button>
      ) : null}
      {photos.length && isAbout ? (
        <QuietLinks>
          <Quiet icon={PhotoCameraRounded} onClick={() => camera.current?.click()} data-mst="talk-check">
            Check {theirs(name)} answers
          </Quiet>
          <input
            ref={camera}
            hidden
            type="file"
            multiple
            accept="image/jpeg,image/png,application/pdf"
            onChange={(event) => {
              const files = Array.from(event.target.files || []);
              event.target.value = '';
              // Files never travel in the address: the photo page finds them by this id.
              if (files.length) navigate(familyPath(child.id, 'photo'), { state: { photos: hold(files) } });
            }}
          />
        </QuietLinks>
      ) : null}
    </>
  );
}
