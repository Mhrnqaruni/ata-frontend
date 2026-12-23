// The boxes above the questions in the new-assessment wizard: what is missing ("Draft with AI"), what the AI wrote and
// why, notes about a whole file, and the marks. Each shows only when it has something to say, once (Phase 1.70, A3).
// Area: assessments

import { Alert, AlertTitle, Button, Typography } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import { NoteText } from '../../components/assessments/uploader/ExtractionReviewNotes';
import { questionName, questionNames } from '../../utils/questionLabels';
import { ANY_TITLE, readingNotes } from './readingNotes';
import { answersFromPaper } from './wizardRules';

// The AI style for a secondary AI action, as on the quiz editor's "Import with AI": the AI stroke as the outline.
const aiOutline = {
  border: '1px solid transparent',
  background: 'linear-gradient(var(--mst-solid), var(--mst-solid)) padding-box, var(--mst-ai-stroke) border-box',
  color: 'var(--mst-ink)',
  '&:hover': { borderColor: 'transparent', filter: 'brightness(1.04)' },
  '& .MuiButton-startIcon svg': { fill: 'url(#mst-ai-grad)' },
};

// "Questions 3 and 5 need …", and what the teacher can do about it.
function missingWords({ labels, missing, tried }) {
  const names = questionNames(labels, missing);
  const [needs, them] = missing.length === 1 ? ['needs', 'it'] : ['need', 'them'];
  return {
    title: `${names[0].toUpperCase()}${names.slice(1)} ${needs} a model answer or marking scheme`,
    line: tried
      ? `The AI couldn't write ${them}. Type ${them} in below, or let the AI try again.`
      : `Type ${them} in below, or let the AI write ${them}.`,
  };
}

// What the AI wrote, and why: the key has no answer there, or there is no key.
function writtenWords({ labels, written, hasKey }) {
  const one = written.length === 1;
  const all = written.length === labels.length;
  const which = all ? '' : ` for ${questionNames(labels, written)}`;
  if (!hasKey) {
    const what = one ? 'answer and marking scheme' : 'answers and marking schemes';
    return { line: `The AI wrote the ${what}${which}. Check ${one ? 'it' : 'them'} below before you go on.` };
  }
  const them = all ? `all ${written.length} answers` : 'them';
  return {
    title: `Your answer key has no ${one ? 'answer' : 'answers'}${which}`,
    line: one
      ? 'The AI wrote it, with its marking scheme. Check it below. If a page is missing, add it with “Add or change files”.'
      : `The AI wrote ${them}, each with its marking scheme. Check them below. If pages are missing, add them with “Add or change files”.`,
  };
}

// Where the notes stand, and for one question what to check there: "Question 4: check the marks."
function notedWords({ labels, at, noted }, config) {
  const names = questionNames(labels, noted);
  if (noted.length > 1) return `Check ${names}: each has a note.`;
  const question = config.sections.flatMap((section) => section.questions)[noted[0]];
  const [title, ...more] = new Set(at.get(question.id).map((note) => note.title));
  if (more.length) return `Check ${names}: it has ${more.length + 1} notes.`;
  if (title === ANY_TITLE) return `Check ${names}: it has a note.`;
  return `${questionName(labels[noted[0]])}: ${title[0].toLowerCase()}${title.slice(1)}.`;
}

function Notice({ severity = 'warning', title, line, noted = [], children, ...alert }) {
  return (
    <Alert severity={severity} {...alert} sx={{ mb: 2, ...alert.sx }}>
      {title && <AlertTitle sx={{ fontWeight: 600 }}>{title}</AlertTitle>}
      {line}
      {noted.map(({ note }, index) => (
        <Typography key={index} variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
          {index === 0 && 'The AI noted: '}
          {note}
        </Typography>
      ))}
      {children}
    </Alert>
  );
}

const FileNotes = ({ title, notes }) => (
  <Notice title={title}>
    {notes.map((note, index) => (
      <NoteText key={index} note={note} place={note.page || note.fileIndex > 1} sx={{ mt: index ? 1.5 : 0 }} />
    ))}
  </Notice>
);

export default function CheckNotices({ config, reading, drafting, disabled, onDraft }) {
  const found = readingNotes(config, reading);
  const { whole, missing, written, noted } = found;
  // The drafting AI's notes about no one question stand in its box, else with the file's.
  const drafts = missing.length || written.length ? [] : whole.draft;
  const paper = [...whole.paper, ...(found.hasKey ? [] : drafts)];
  const key = written.length ? [] : [...whole.key, ...(found.hasKey ? drafts : [])];
  return (
    <>
      {missing.length > 0 && (
        <Notice
          {...missingWords(found)}
          noted={written.length ? [] : whole.draft}
          // On a phone the words keep the line beside the icon, and "Draft with AI" goes under them.
          sx={{
            flexWrap: 'wrap',
            '& .MuiAlert-message': { flex: '1 1 240px' },
            '& .MuiAlert-action': { alignItems: 'center', py: 1, mr: 0 },
          }}
          action={
            <Button
              variant="outlined"
              onClick={onDraft}
              disabled={disabled}
              startIcon={<AutoAwesomeRounded />}
              sx={aiOutline}
            >
              {drafting ? 'Drafting…' : 'Draft with AI'}
            </Button>
          }
        />
      )}
      {written.length > 0 && (
        <Notice
          severity={found.hasKey ? 'warning' : 'info'}
          {...writtenWords(found)}
          noted={[...whole.key, ...whole.draft]}
        />
      )}
      {paper.length > 0 && <FileNotes title="Check your question paper" notes={paper} />}
      {key.length > 0 && <FileNotes title="Check your answer key" notes={key} />}
      {config.marksNotice && <Notice severity="info" line={config.marksNotice} />}
      {reading?.allocationWarning && (
        <Notice line={`${reading.allocationWarning} Check and set each question’s marks before starting grading.`} />
      )}
      {noted.length > 0 && <Notice line={notedWords(found, config)} />}
      {answersFromPaper(reading) && (
        <Notice line="The model answers were read from this paper. If they're a student's answers, replace the paper above with a blank one." />
      )}
    </>
  );
}
