// A saved photo or file, big (design B6 "the photo big"): every page one under the other, and "‹ Back". Where a test's
// photos came in two goes, the link's state holds the later ones (`more`), and their pages follow.
// Area: family

import { Suspense } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { lazyPage } from '../../../services/pageViews';
import { familyPath } from '../familyPaths';
import { useFamily } from '../useFamily';
import { InnerPage } from '../ui/Frame';
import { Button, Shape, Title } from '../ui/parts';
import { GONE, NONE, isPdf, useSavedPages, useUrls } from './files';
import { fileWord } from './fileWords';
import './photo.css';

const PdfPages = lazyPage(() => import('./PdfPages'));

export default function BigPhotoPage() {
  const { material_id: id } = useParams();
  const { child } = useFamily();
  const location = useLocation();
  const navigate = useNavigate();
  const pages = useSavedPages(child.id, id, { more: location.state?.more });
  const files = pages.data ?? NONE;
  const urls = useUrls(files);
  // "‹ Back" goes one page back when there is one, as the phone's own Back does; else to the page it names.
  const oneBack = (event) => {
    if (location.key === 'default' || !event.target.closest('[data-mst="back"]')) return;
    event.preventDefault();
    navigate(-1);
  };
  return (
    <div onClickCapture={oneBack}>
      <InnerPage backTo={location.state?.from ?? familyPath(child.id, 'photos')}>
        {pages.isError ? (
          GONE.includes(pages.error?.response?.status) ? (
            <>
              <Title>We can’t find this page.</Title>
              <Button to="/family">Home</Button>
            </>
          ) : (
            <>
              <Title>We can’t show this just now.</Title>
              <p className="pa-lead">Everything is safe.</p>
              <Button onClick={() => pages.refetch()}>Try again</Button>
            </>
          )
        ) : !pages.data ? (
          <Shape />
        ) : (
          <>
            <div className="pa-sr">
              <Title>{`Your ${fileWord(files)}`}</Title>
            </div>
            {files.map((file, n) =>
              isPdf(file) ? (
                <Suspense key={urls[n] ?? n} fallback={<Shape />}>
                  <PdfPages url={urls[n]} />
                </Suspense>
              ) : urls[n] ? (
                <img key={urls[n]} className="ph-full" src={urls[n]} alt={`Page ${n + 1} of your ${fileWord(files)}`} />
              ) : null
            )}
          </>
        )}
      </InnerPage>
    </div>
  );
}
