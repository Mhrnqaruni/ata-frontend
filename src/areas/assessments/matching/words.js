// The words for a paper that is given to a student of the class, and taken back (Phase 1.73, W4; design.md part 5), and
// what stands on the paper: its name and number, each null when it couldn't be read.
// Area: assessments

// The list calls a paper by this when its name couldn't be read (the server's word); in a sentence it's no name.
const UNREAD = 'Unknown student';

// An unmatched paper, from its row in the list or from its own page's answer: { id, name, number }.
export const paperOf = ({ entityId, studentId, studentName, paperNumber }) => ({
  id: entityId ?? studentId,
  name: studentName && studentName !== UNREAD ? studentName : null,
  number: paperNumber ?? null,
});

// "Charlotte Jones, 23102", or the name alone.
const said = ({ name, number }) => [name, number].filter(Boolean).join(', ');
const COULDNT_READ = "The name on the paper couldn't be read";
const paperSays = (paper) => (paper.name ? `The paper says ${said(paper)}.` : `${COULDNT_READ}.`);

export const WORDS = {
  open: 'Match to a student…',
  title: (paper) => `Match ${paper.name ?? 'this paper'} to a student?`,
  text: (paper) =>
    `${paperSays(paper)} Its marks and feedback go to the student you choose. You can take it back later.`,
  field: 'Student on the class list',
  choose: 'Choose a student',
  loading: 'Loading the class list…',
  loadFailed: "Couldn't load the class list. Check the connection, then try again.",
  tryAgain: 'Try again',
  chooseFirst: 'Choose the student first.',
  similar: 'Similar name',
  hasPaper: 'Has a paper already',
  allHavePapers: 'Every student on the list has a paper already.',
  emptyList: 'There are no students on the class list.',
  close: 'Close',
  match: 'Match',
  matching: 'Matching…',
  matchFailed: "Couldn't match them. Nothing has changed, so try again.",
  matched: (paper, student) => (paper.name ? `${paper.name} matched to ${student}` : `Paper matched to ${student}`),
  undo: 'Undo',
  // On the student who got the paper: the small line in the list, and the box on the paper's page.
  onThePaper: (paper) => (paper.name ? `On the paper: ${said(paper)}` : COULDNT_READ),
  youMatched: (paper, student) => `${paperSays(paper)} You matched ${paper.name ? 'it' : 'the paper'} to ${student}.`,
  takeBack: 'Take it back',
  takenBack: 'Taken back. The paper is under “Not matched” again.',
  takeBackFailed: "Couldn't take it back. Nothing has changed, so try again.",
};

// A student in the window's list: "Charlot Jones · 23105", and the small second line.
export const label = ({ name, number }) => [name, number].filter(Boolean).join(' · ');
export const secondLine = ({ hasPaper, similar }) => (hasPaper ? WORDS.hasPaper : similar ? WORDS.similar : null);

// What the window says instead of its list when nobody can be chosen; null while somebody can.
export function nobody(students) {
  if (!students.length) return WORDS.emptyList;
  return students.every((student) => student.hasPaper) ? WORDS.allHavePapers : null;
}
