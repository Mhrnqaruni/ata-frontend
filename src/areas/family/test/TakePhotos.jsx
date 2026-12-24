// The button that takes the photos of a test on paper (Phase 1.71's follow-up, C7): the phone's own camera, photos and files,
// sent at once, as homework is. When they don't get through, they're still here and the same button sends them again.
// Area: family

import { useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { familyApi } from '../familyApi';
import { useChooser } from '../photo/PhotoInput';
import { NONE } from '../photo/files';
import { fileWord } from '../photo/fileWords';
import { uploadOf } from '../photo/inHand';
import { sendProblem, tooBig, withPages } from '../photo/photoRules';
import { smaller } from '../photo/smaller';
import useSupportContact from '../settings/useSupportContact';
import { Button, Message, Quiet, QuietLinks } from '../ui/parts';
import { photoWords } from './testWords';

/** Sends the pages as one set of photos and gives back its id. The same pages again are the same upload. */
async function send(childId, pages) {
  const upload = uploadOf(pages);
  if (!upload.materialId) {
    const files = await Promise.all(pages.map((page) => smaller(page)));
    if (tooBig(files)) throw Object.assign(new Error('too big'), { response: { status: 413 } });
    const form = new FormData();
    form.append('title', '');
    form.append('purpose', 'work');
    files.forEach((file) => form.append('files', file));
    upload.materialId = (await familyApi.uploadMaterial(childId, upload.uploadId, form)).id;
  }
  return upload.materialId;
}

/**
 * `children`: the button's words on a phone. `onPick()` hears of the photos before they're sent, `onSent(id)` gets their id, also when
 * the parent has gone on to another page.
 */
export default function TakePhotos({ childId, second, onPick, onSent, children }) {
  const contact = useSupportContact();
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const [pages, setPages] = useState(NONE);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(null); // { words, fix }, see sendProblem
  const chooser = useChooser((picked) => {
    const { files, problem } = withPages(NONE, picked);
    onPick?.();
    if (files.length) void go(files);
    else setFailed({ words: problem, fix: 'other' });
  });

  async function go(files) {
    setPages(files);
    setFailed(null);
    setSending(true);
    let id;
    try {
      id = await send(childId, files);
    } catch (error) {
      setFailed(sendProblem(error, files));
      setSending(false);
      return;
    }
    onSent(id);
  }

  const again = failed?.fix === 'again';
  return (
    <>
      <Button
        icon={PhotoCameraRounded}
        second={second}
        busy={sending}
        busyWords={`Sending your ${fileWord(pages)}…`}
        onClick={again ? () => go(pages) : chooser.open}
        data-mst="test-photos"
      >
        {again ? 'Send again' : photoWords(children, touch)}
      </Button>
      {failed ? <Message>{failed.words}</Message> : null}
      {again ? (
        <QuietLinks>
          <Quiet onClick={chooser.open} data-mst="test-other-photos">
            {photoWords('Take other photos', touch)}
          </Quiet>
        </QuietLinks>
      ) : null}
      {failed?.fix === 'write' ? (
        <p>
          <a className="pa-link" href={contact.href}>
            {contact.words}
          </a>
        </p>
      ) : null}
      {chooser.input}
    </>
  );
}
