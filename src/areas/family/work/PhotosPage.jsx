// All your photos and files (Phase 1.71, design B9): everything that was ever added, small, with its day. A press opens
// it, to check it, get help or make a quiz, so that nobody has to take the same photo twice.
// Area: family

import { useInfiniteQuery } from '@tanstack/react-query';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useMediaQuery } from '@mui/material';
import { useAuth } from '../../../hooks/useAuth';
import { CantShow, Wait } from '../home/states';
import usePhotoChooser from '../home/usePhotoChooser';
import { parentApi, parentKeys } from '../parentApi';
import { useFamily } from '../useFamily';
import { InnerPage } from '../ui/Frame';
import { Button, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import Shot from './Shot';
import './work.css';

function usePhotos(childId) {
  const userId = useAuth().user?.id;
  return useInfiniteQuery({
    queryKey: parentKeys.photos(userId, childId),
    queryFn: ({ pageParam, signal }) => parentApi.photos(childId, { before: pageParam }, { signal }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.next ?? undefined,
    enabled: !!userId,
    staleTime: 0,
  });
}

export default function PhotosPage() {
  const { child } = useFamily();
  return <Photos key={child.id} child={child} />;
}

function Photos({ child }) {
  const photos = usePhotos(child.id);
  const add = usePhotoChooser(child.id);
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const items = photos.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <InnerPage from="work">
      <Title>All your photos and files</Title>
      {!photos.data ? photos.isError ? <CantShow onRetry={() => photos.refetch()} /> : <Wait /> : null}
      {photos.data && !items.length ? (
        <>
          <p className="pa-lead">No photos or files yet.</p>
          <Button icon={PhotoCameraRounded} onClick={add.open} data-mst="photos-add">
            {touch ? 'Take a photo' : 'Add a photo'}
          </Button>
          {add.input}
        </>
      ) : null}
      {items.length ? (
        <ul className="pa-shots">
          {items.map((item) => (
            <Shot key={item.materialId} childId={child.id} item={item} />
          ))}
        </ul>
      ) : null}
      {photos.isFetchNextPageError ? <Message>We can’t show more just now.</Message> : null}
      {photos.hasNextPage ? (
        <QuietLinks>
          <Quiet busy={photos.isFetchingNextPage} onClick={() => photos.fetchNextPage()} data-mst="photos-more">
            Show more
          </Quiet>
        </QuietLinks>
      ) : null}
    </InnerPage>
  );
}
