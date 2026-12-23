// The AI's notes on how it read a paper and its key: what to check, the note, other readings, and its place in the file
// (Phase 1.70's follow-up, design.md §2.3). areas/assessments/readingNotes.js chooses the notes and gives their titles.
// Area: assessments

import { Alert, Box, Typography } from '@mui/material';

/** One note. `place`: whether to say where in the file it is. */
export function NoteText({ note, place = true, sx }) {
  return (
    <Box sx={{ overflowWrap: 'anywhere', ...sx }}>
      <Typography variant="body2">{note.note}</Typography>
      {note.readings.length > 0 && (
        <>
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            It could be:
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {note.readings.map((reading) => (
              <Typography component="li" variant="body2" key={reading}>
                {reading}
              </Typography>
            ))}
          </Box>
        </>
      )}
      {place && note.place && <Typography sx={{ mt: 0.5, fontSize: 12, lineHeight: '16px' }}>{note.place}</Typography>}
    </Box>
  );
}

/** The notes at one question, in one box. */
export function QuestionReadingNotes({ notes }) {
  if (!notes.length) return null;
  return (
    <Alert severity="warning">
      {notes.map((note, index) => (
        <Box key={index} sx={{ mt: index ? 1.5 : 0 }}>
          <Typography variant="body2" fontWeight={600}>
            {note.title}
          </Typography>
          <NoteText note={note} />
        </Box>
      ))}
    </Alert>
  );
}
