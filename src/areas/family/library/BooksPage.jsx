// The page "Books", or "Topics" (follow-up, design C12): the school year, the child's subjects, their books and topics.
// The ticks stay on the page until the press at its foot puts them into the card of "Practise".
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import useMediaQuery from '@mui/material/useMediaQuery';
import { familyPath } from '../familyPaths';
import { theirs } from '../familyWords';
import { ANY_FILE } from '../photo/addRules';
import { useChooser } from '../photo/PhotoInput';
import useCard from '../practise/useCard';
import { NO_INTERNET, problemWords } from '../problemWords';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Row, Rows, Shape, Title } from '../ui/parts';
import { useFamily } from '../useFamily';
import {
  asksStudies,
  barNames,
  CHOOSE,
  isBare,
  listNow,
  notHereYet,
  openingAt,
  shelfWord,
  stillThere,
  subjectLabel,
  subjectNow,
  subjectsFor,
  tickOne,
  TOO_MANY,
  unsaid,
  pressWords,
} from './libraryRules';
import List from './Lists';
import { Nothing, Source, YearPick } from './pageParts';
import Shelf from './Shelf';
import { useLibrary } from './useLibrary';
import './library.css';

// Where she was, by the page's place in the browser's history: all of it is there again after "Back".
const seen = new Map();
const MOST_SEEN = 20; // more than anybody goes back through

function Books({ child }) {
  const { key, state } = useLocation();
  const back = useNavigationType() === 'POP';
  const navigate = useNavigate();
  const { announce } = useFamily();
  const card = useCard(child);
  const memo = `${child.id}.${key}`;
  const [page, setPage] = useState(
    () => seen.get(memo) ?? { ...openingAt(state?.open, card.chapters), draft: card.chapters }
  );
  const [full, setFull] = useState(false); // a sixth tick was tried
  const year = page.year ?? child.gradeLevel;
  const query = useLibrary(child.id, year);
  const { data } = query;
  const { shown, missing } = subjectsFor(data?.subjects ?? [], child.subjects, year);
  const subject = subjectNow(shown, { pressed: page.subject, last: data?.last, ask: unsaid(child) });
  const listId = subject && listNow(subject, page.lists[subject.subject]);
  const entry = subject?.entries.find(({ id }) => id === listId);
  const chosen = data ? stillThere(page.draft, data) : page.draft;

  useEffect(() => {
    seen.delete(memo);
    seen.set(memo, page);
    if (seen.size > MOST_SEEN) seen.delete(seen.keys().next().value);
  }, [memo, page]);
  const stood = useRef(back); // after "Back" the browser finds the old place by itself
  useEffect(() => {
    if (!data || stood.current) return;
    stood.current = true; // opened with something chosen, the page stands at the first tick
    document.querySelector('.pa-chapters input:checked')?.scrollIntoView({ block: 'center' });
  }, [data]);

  const change = (part) => {
    setFull(false); // the words for a sixth tick go with the next press
    setPage((before) => ({ ...before, ...part }));
  };
  const here = (id) => ({ subject: subject.subject, lists: { ...page.lists, [subject.subject]: id } });
  function open(id) {
    change(here(id));
    window.scrollTo(0, 0); // another list begins at its top
  }
  function tick(chapter, on) {
    const next = tickOne(chosen, chapter, on);
    change({ draft: next.chosen, ...here(listId) });
    setFull(next.full);
    announce(next.full ? TOO_MANY : `${next.chosen.length} ticked`);
  }

  const leave = () => {
    if (state?.listBelow) navigate(-Number(state.listBelow));
    else navigate(familyPath(child.id, 'practise'), { replace: true, state: { card: card.toOther.card } });
  };
  function use() {
    card.change({ chapters: chosen });
    leave();
  }
  // Photos of a page: a phone has its three ways in the card; a computer asks for the files at once, here.
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const files = useChooser(
    (picked) => {
      card.files.add(picked);
      leave();
    },
    { kinds: ANY_FILE }
  );
  function photo() {
    if (!touch) files.open();
    else {
      card.change({ adding: true });
      leave();
    }
  }

  const subjectsPath = `/family/settings/children/${encodeURIComponent(child.id)}/subjects`;
  const name = isolated(child.displayName);
  const word = shelfWord(child.gradeLevel);

  let body = <Shape />;
  if (query.isError && !data)
    body = (
      <>
        <Message>{problemWords(query.error)}</Message>
        <Button second onClick={() => query.refetch()} data-mst="books-again">
          Try again
        </Button>
      </>
    );
  else if (data && !shown.length)
    body = <Nothing word={word} missing={missing} subjectsPath={subjectsPath} onWrite={leave} onPhoto={photo} />;
  else if (data)
    body = (
      <>
        {subject ? null : <h2 className="pa-h2">Which subject?</h2>}
        {shown.length > 1 || !subject ? (
          <div className="pa-pick pa-subjects" data-n={shown.length} role="group" aria-label="Subject">
            {shown.map((one) => (
              <button
                key={one.subject}
                type="button"
                aria-pressed={one === subject}
                onClick={() => change({ subject: one.subject })}
                data-mst="books-subject"
              >
                {subjectLabel(one)}
              </button>
            ))}
          </div>
        ) : null}
        {missing.length ? <p className="pa-small">{notHereYet(missing)}</p> : null}
        {listId === CHOOSE ? (
          <Shelf childName={child.displayName} subject={subject} onOpen={open} onPhoto={photo} />
        ) : null}
        {entry ? (
          <List
            entry={entry}
            subject={subject.subject}
            year={year}
            childName={child.displayName}
            chosen={chosen}
            onTick={tick}
            onBooks={subject.entries.some(({ kind }) => kind === 'book') ? () => open(CHOOSE) : null}
            onWrite={leave}
            onPhoto={photo}
          />
        ) : null}
        {asksStudies(child) && year === child.gradeLevel ? (
          <Rows>
            <Row
              title={`What does ${name} study?`}
              small={`Then we show only ${theirs(name)} subjects.`}
              to={subjectsPath}
              state={{ from: 'library' }}
              data-mst="books-study"
            />
          </Rows>
        ) : null}
        {subject ? <Source books={listId === CHOOSE || (entry?.kind === 'book' && !isBare(entry))} /> : null}
      </>
    );

  return (
    <InnerPage
      backTo={familyPath(child.id, 'practise')}
      backWords="Practise"
      offline={data ? undefined : NO_INTERNET}
      foot={
        chosen.length ? (
          <footer className="pa-foot" style={{ display: 'grid', gap: 10 }}>
            <p className="pa-chosen" data-full={full ? '' : undefined}>
              {full ? TOO_MANY : barNames(chosen)}
            </p>
            <Button onClick={use} data-mst="books-use">
              {pressWords(chosen)}
            </Button>
          </footer>
        ) : null
      }
    >
      <div className="pa-lib-top">
        <Title>{word}</Title>
        <YearPick year={year} onPick={(picked) => change({ year: picked })} />
      </div>
      {year !== child.gradeLevel ? <p className="pa-small">{`This doesn’t change ${theirs(name)} own year.`}</p> : null}
      {body}
      {files.input}
    </InnerPage>
  );
}

export default function BooksPage() {
  const { child } = useFamily();
  return <Books key={child.id} child={child} />;
}
