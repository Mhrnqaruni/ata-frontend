// A child's work (Phase 1.71, design B9, K17): on top the search and the filters, then what isn't finished yet, and below
// it everything that was made or asked, under its day.
// Area: family

import { useEffect, useRef, useState } from 'react';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { useMediaQuery } from '@mui/material';
import { familyPath } from '../familyPaths';
import { theirs } from '../familyWords';
import { CantShow, Wait } from '../home/states';
import usePhotoChooser from '../home/usePhotoChooser';
import { useFamily } from '../useFamily';
import { PlacePage } from '../ui/Frame';
import { Button, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import Found from './Found';
import Search from './Search';
import useChoice from './useChoice';
import useOpened from './useOpened';
import useWork from './useWork';
import WorkRows from './WorkRows';
import { byDay, isolated } from './workWords';
import './work.css';

const A_MOMENT = 1000; // ms; longer than this, the page says that it's looking
const MOST_OPEN = 5; // as many as the server sends for "Not finished yet"; are there more, a button leads to all of them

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
  const list = useWork(child.id, choice.asked); // the same one while nothing is chosen or typed
  const looking = useLasting(list.isPlaceholderData && !list.isPaused);
  const first = all.data?.pages[0];
  if (!first)
    return <PlacePage place="work">{all.isError ? <CantShow onRetry={() => all.refetch()} /> : <Wait />}</PlacePage>;

  return (
    <PlacePage place="work">
      <Title tab="Work">{`${theirs(isolated(child.displayName))} work`}</Title>
      {first.items.length ? (
        <>
          <Search
            name={child.displayName}
            choice={choice}
            counts={(list.data?.pages[0] ?? first).counts}
            looking={looking}
          />
          <List childId={child.id} list={list} choice={choice} old={looking} />
        </>
      ) : (
        <NothingYet childId={child.id} />
      )}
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
function List({ childId, list, choice, old }) {
  const opened = useOpened(childId);
  const here = useRef(null);
  const shown = list.data?.pages[0]; // with what it was asked for: the old list stays until the new one is there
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

  const items = list.data.pages.flatMap((page) => page.items);
  const offline = list.isPlaceholderData && list.isPaused;
  const everything = !Object.keys(shown.asked).length;
  const rows = { childId, opened, from: 'work' };
  // These buttons go with the list they belong to: a keyboard goes on from the new one.
  const press = (what) => () => {
    what();
    here.current.focus({ preventScroll: true });
  };
  return (
    <>
      {offline ? <p role="status">No internet just now. We try again by ourselves.</p> : null}
      <div ref={here} tabIndex={-1} className="pa-list" data-old={old || offline ? '' : undefined}>
        {everything ? (
          <Days {...rows} items={items} open={shown.unfinished} onOpen={press(() => choice.choose('finished', 'no'))} />
        ) : (
          <Found
            page={shown}
            onEverything={press(choice.everything)}
            onAllKinds={press(() => choice.choose('kind', ''))}
          >
            <WorkRows {...rows} items={items} withDay />
          </Found>
        )}
        {list.isFetchNextPageError ? <Message>We can’t show more just now.</Message> : null}
        <QuietLinks>
          {list.hasNextPage ? (
            <Quiet busy={list.isFetchingNextPage} onClick={() => list.fetchNextPage()} data-mst="work-more">
              Show more
            </Quiet>
          ) : null}
          {everything ? (
            <Quiet to={familyPath(childId, 'photos')} state={{ listBelow: true }} data-mst="all-photos">
              All your photos and files
            </Quiet>
          ) : null}
        </QuietLinks>
      </div>
    </>
  );
}

/** The whole list: what still waits for somebody (`open`, the newest of it), then everything else under its day. */
function Days({ items, open, onOpen, ...rows }) {
  const { items: waiting, count } = open ?? { items: [] };
  const rest = items.filter(({ id }) => !waiting.some((one) => one.id === id));
  return (
    <>
      {waiting.length ? (
        <section className="pa-day">
          <div className="pa-headline">
            <h2 className="pa-h2">Not finished yet</h2>
            {count > MOST_OPEN ? <Quiet onClick={onOpen} data-mst="work-open">{`See all ${count}`}</Quiet> : null}
          </div>
          <WorkRows {...rows} items={waiting} />
        </section>
      ) : null}
      {byDay(rest).map(({ day, items: some }) => (
        <section key={day} className="pa-day" aria-label={day}>
          <h2 className="pa-h2 pa-gap">{day}</h2>
          <WorkRows {...rows} items={some} />
        </section>
      ))}
    </>
  );
}
