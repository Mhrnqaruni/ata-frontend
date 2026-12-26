// What it's about, at the top of every card on "Practise" (follow-up, design C6, C8, C12): words, photos, files or
// chapters. With files or chapters the field asks for a part of them instead; what stood there stays.
// Area: family

import { Fragment, useEffect } from 'react';
import { familyPath } from '../familyPaths';
import ChosenRows from '../library/ChosenRows';
import { CHAPTER_GONE, hasShelf, partLabel, shelfWord } from '../library/libraryRules';
import { useExample } from '../library/useLibrary';
import AddFiles from '../photo/AddFiles';
import { counted } from '../photo/addRules';
import FileRows from '../photo/FileRows';
import { isEmpty } from './choiceRules';
import TopicField from './TopicField';

/**
 * `card` is the page's useCard(); `wrong`, `refs` and `clear` are the form's useProblems(['pages', 'topic' …]);
 * `gone`: her chapters as they were sent, when the server didn't know one of them any more; `onEnter(event)`: Enter in
 * any of its fields; `quick` stands under the field while nothing is typed or chosen; the rest goes to that field.
 */
export default function About({ child, card, wrong, refs, clear, gone, onEnter, quick, ...field }) {
  const { text, rows, files, chapters, adding, change, toOther } = card;
  const example = useExample(child);
  const ofFiles = counted(rows).length > 0;
  const ofChapters = chapters.length > 0;
  useEffect(() => {
    if (adding) change({ adding: false }); // "Books" asked for a photo, and AddFiles has opened its ways
  }, [adding, change]);
  let label = 'What about?';
  let hint = `For example: ${example}`;
  if (ofFiles) [label, hint] = ['Only a part of it?', 'You can leave this empty. For example: only the hard words'];
  if (ofChapters) hint = 'You can leave this empty. For example: only the graphs';
  if (ofChapters && !ofFiles) label = partLabel(chapters);
  const words = (
    <TopicField
      key="words"
      childId={child.id}
      label={label}
      hint={hint}
      text={text}
      onText={(now) => {
        change({ text: now });
        clear('topic');
      }}
      wrong={wrong.topic}
      inputRef={refs.topic}
      onEnter={onEnter}
      {...field}
    />
  );
  const shelf = hasShelf(child.gradeLevel)
    ? { word: shelfWord(child.gradeLevel), to: familyPath(child.id, 'books'), state: toOther }
    : null;
  const add = (
    <AddFiles
      key="add"
      more={rows.length > 0}
      shelf={shelf}
      openNow={adding}
      onAdd={(picked) => {
        files.add(picked);
        clear('topic');
        clear('pages');
      }}
    />
  );
  if (!rows.length && !ofChapters) return [words, isEmpty(card) ? <Fragment key="quick">{quick}</Fragment> : null, add];
  const chosen = ofChapters ? (
    <ChosenRows
      key="chosen"
      childId={child.id}
      chosen={chapters}
      toOther={toOther}
      problem={gone === chapters ? CHAPTER_GONE : ''}
      onChange={(now) => {
        change({ chapters: now });
        clear('topic');
      }}
    />
  ) : null;
  const list = rows.length ? (
    <FileRows
      key="rows"
      childId={child.id}
      files={files}
      rows={rows}
      wrong={Boolean(wrong.pages)}
      inputRef={refs.pages}
      onChoose={() => clear('pages')}
      onEnter={onEnter}
    />
  ) : null;
  return [chosen, list, add, words];
}
