// A paper before it goes out (Phase 1.71's follow-up, C9): its pages as pictures, and the button to share, print or keep
// it. It's made as soon as the page opens, because a phone lets it through only right after a press.
// Area: family

import { Suspense, useEffect, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import FileDownloadRounded from '@mui/icons-material/FileDownloadRounded';
import IosShareRounded from '@mui/icons-material/IosShareRounded';
import PrintRounded from '@mui/icons-material/PrintRounded';
import { lazyPage } from '../../../services/pageViews';
import { InnerPage } from '../ui/Frame';
import { Button, Message, Title } from '../ui/parts';
import { canShare, printPages, saveFile, shareFile } from './shareFile';
import './share.css';

const Drawing = lazyPage(() => import('./Drawing'));

const EMPTY = (
  <div className="pa-papers">
    <span />
  </div>
);

/** What can be done with it: on a phone one press for everything, on a computer the printer and the file. */
function Ways({ made }) {
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const [refused, setRefused] = useState(false);
  if (!made) return <Button busy>Share or print</Button>;
  if (touch && !refused && canShare(made.file)) {
    const share = async () => setRefused((await shareFile(made.file)) === 'refused');
    return (
      <Button icon={IosShareRounded} onClick={share} data-mst="paper-share">
        Share or print
      </Button>
    );
  }
  return (
    <div className="pa-two">
      <Button icon={PrintRounded} onClick={() => printPages(made.pictures, made.file.name)} data-mst="paper-print">
        Print
      </Button>
      <Button second icon={FileDownloadRounded} onClick={() => saveFile(made.file)} data-mst="paper-save">
        Download PDF
      </Button>
    </div>
  );
}

/**
 * `make()` gives the paper: what Sheets lays out, and the `file`'s name. `lead(pages)` is the line under the title, for
 * "2 pages". `where` is InnerPage's way back.
 */
export default function SharePage({ make, title, lead, where }) {
  const [paper] = useState(make); // what the page behind it knew at the press
  const [made, setMade] = useState(null); // { file, pictures }
  const [failed, setFailed] = useState(false);
  useEffect(() => () => made?.pictures.forEach((url) => URL.revokeObjectURL(url)), [made]);

  const count = made?.pictures.length;
  const foot = (
    <footer className="pa-foot">
      {failed ? (
        <Button onClick={() => setFailed(false)} data-mst="paper-again">
          Try again
        </Button>
      ) : (
        <Ways made={made} />
      )}
    </footer>
  );
  return (
    <InnerPage {...where} foot={foot}>
      <Title tab="Share or print">{title}</Title>
      <p className="pa-lead">{made ? lead(count === 1 ? '1 page' : `${count} pages`) : '\u00A0'}</p>
      {failed ? <Message>We couldn’t make the paper. Try again.</Message> : null}
      {made ? (
        <div className="pa-papers">
          {made.pictures.map((src, n) => (
            <img key={src} src={src} alt={`Page ${n + 1} of ${count}`} />
          ))}
        </div>
      ) : failed ? null : (
        <Suspense fallback={EMPTY}>
          <Drawing paper={paper} meanwhile={EMPTY} onMade={setMade} onFail={setFailed} />
        </Suspense>
      )}
    </InnerPage>
  );
}
