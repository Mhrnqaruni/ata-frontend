// What the AI tools' qualification and exam board lists offer, which option a stored value shows, and the level text the
// tools send. Plain functions, apart from the form, so a node test can read them (Phase 1.59, SOT-12).
// Area: ai_tools

// The words each list offers, which are also what is stored and sent. The form adds None first and Other last.
export const QUALIFICATIONS = [
  'KS3',
  'GCSE',
  'AS level',
  'A level',
  'BTEC',
  'Functional Skills',
  'National 5',
  'Higher',
];
export const BOARDS = ['AQA', 'Pearson Edexcel', 'OCR', 'WJEC/Eduqas', 'CCEA', 'SQA'];

// A list's value for its Other option: the words typed in the box below it are then the value.
export const OTHER = 'other';

/**
 * The option of `options` that a stored value shows: the one it matches, ignoring capitals; OTHER for any other words;
 * '' (None) for none. It only seeds a list when the form opens. It never runs on each keystroke, or typing "aqa" in
 * Other's box would flip the list to AQA.
 */
export function pickFor(value, options) {
  const words = (value || '').trim().toLowerCase();
  if (!words) return '';
  return options.find((option) => option.toLowerCase() === words) ?? OTHER;
}

// Turns the picked options into the one grade_level text the tools send; falls back to the old free-text level.
export function educationLabel(value, legacy) {
  if (!value) return legacy;
  const year =
    value.year === 'reception' ? 'Reception' : value.year ? value.year.replace('year_', 'Year ') : 'Year not specified';
  return [
    'England',
    year,
    value.qualification?.trim() ? `Qualification: ${value.qualification.trim()}` : '',
    value.board?.trim() ? `Exam board: ${value.board.trim()}` : '',
  ]
    .filter(Boolean)
    .join('; ');
}
