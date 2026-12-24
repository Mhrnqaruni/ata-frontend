// A child's work (Phase 1.71, design B9): everything made or asked, under its day, and what the child can do and should
// practise. From eleven things on, a search field and a button for each kind stand over the list (the follow-up's C4).
// Area: family

import { Fragment, useEffect, useState } from 'react';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useMediaQuery } from '@mui/material';
import { familyPath } from '../familyPaths';
import { theirs } from '../familyWords';
import { CantShow, Wait } from '../home/states';
import usePhotoChooser from '../home/usePhotoChooser';
import { useFamily } from '../useFamily';
import { PlacePage } from '../ui/Frame';
import { Button, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import CanCard from './CanCard';
import Found from './Found';
import Search from './Search';
import useChoice from './useChoice';
import useOpened from './useOpened';
import useWork from './useWork';
import WorkRows from './WorkRows';
import { byDay, isolated } from './workWords';
import './work.css';

const A_MOMENT = 1000; // ms; longer than this, the page says that it's looking

export default function WorkPage() {
  const { child } = useFamily();
  return <Work key={child.id} child={child} />;
}

/** True once `on` has lasted longer than a moment. */
function useLasting(on) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    const timer = setTimeout(() => setLong(true), A_MOMENT);
    return () => {
      clearTimeout(timer);
      setLong(false);
    };
  }, [on]);
  return on && long;
}

function Work({ child }) {
  const choice = useChoice();
  const all = useWork(child.id);
  const list = useWork(child.id, choice); // the same one while nothing is pressed or typed
  const looking = useLasting(list.isPlaceholderData && !list.isPaused);
  const first = all.data?.pages[0];
  if (!first)
    return <PlacePage place="work">{all.isError ? <CantShow onRetry={() => all.refetch()} /> : <Wait />}</PlacePage>;

  const nothing = !first.items.length && !first.can?.length && !first.more?.length;
  return (
    <PlacePage place="work">
      <Title tab="Work">{`${theirs(isolated(child.displayName))} work`}</Title>
      {nothing ? <NothingYet childId={child.id} /> : null}
      {first.many ? <Search name={child.displayName} choice={choice} looking={looking} /> : null}
      {nothing ? null : <List child={child} first={first} list={list} choice={choice} old={looking} />}
    </PlacePage>
  );
}

function NothingYet({ childId }) {
  const photo = usePhotoChooser(childId);
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  return (
    <>
      <p className="pa-lead">Nothing here yet. Take a photo of homework, and you’ll find it here again.</p>
      <Button icon={PhotoCameraRounded} onClick={photo.open} data-mst="work-photo">
        {touch ? 'Take a photo' : 'Add a photo'}
      </Button>
      {photo.input}
    </>
  );
}

/** What was asked for last and is there. `old`: the next list is on its way for longer than a moment. */
function List({ child, first, list, choice, old }) {
  const opened = useOpened(child.id);
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const shown = list.data?.pages[0]; // its kind and word: the old list stays until the new one is there
  if (!shown)
    return list.isError ? (
      <>
        <Message>We can’t show this just now.</Message>
        <Button second onClick={() => list.refetch()} data-mst="work-again">
          Try again
        </Button>
      </>
    ) : (
      <Wait />
    );

  const offline = list.isPlaceholderData && list.isPaused;
  const everything = shown.kind === 'all' && !shown.word;
  const card = everything ? <CanCard name={child.displayName} can={first.can} more={first.more} /> : null;
  const rows = { childId: child.id, opened, from: 'work' };
  return (
    <>
      {offline ? <p role="status">No internet just now. We try again by ourselves.</p> : null}
      <div className="pa-list" data-old={old || offline ? '' : undefined}>
        {first.many ? null : card}
        {shown.word ? (
          <Found asked={shown} count={items.length} more={list.hasNextPage} choice={choice}>
            <WorkRows {...rows} items={items} withDay />
          </Found>
        ) : (
          byDay(items).map(({ day, items: some }, n) => (
            <Fragment key={day}>
              <section className="pa-day" aria-label={day}>
                <h2 className="pa-h2 pa-gap">{day}</h2>
                <WorkRows {...rows} items={some} />
              </section>
              {n === 0 && first.many ? card : null}
            </Fragment>
          ))
        )}
        {!items.length && !shown.word ? <p className="pa-lead">Nothing here yet.</p> : null}
        {list.isFetchNextPageError ? <Message>We can’t show more just now.</Message> : null}
        <QuietLinks>
          {list.hasNextPage ? (
            <Quiet busy={list.isFetchingNextPage} onClick={() => list.fetchNextPage()} data-mst="work-more">
              Show more
            </Quiet>
          ) : null}
          {everything ? (
            <Quiet to={familyPath(child.id, 'photos')} state={{ listBelow: true }} data-mst="all-photos">
              All your photos and files
            </Quiet>
          ) : null}
        </QuietLinks>
      </div>
    </>
  );
}
