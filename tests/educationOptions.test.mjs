// The AI tools' qualification and exam board lists (Phase 1.59 D4, SOT-12): the words each list offers, which option a
// stored value shows when the form opens, and the level text the tools send, which the server's check must accept.
// Area: ai_tools
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, OTHER, QUALIFICATIONS, educationLabel, pickFor } from '../src/components/common/educationOptions.js';

test('the lists are the ones the tools offer, each word short enough for the server', () => {
  assert.deepEqual(QUALIFICATIONS, [
    'KS3',
    'GCSE',
    'AS level',
    'A level',
    'BTEC',
    'Functional Skills',
    'National 5',
    'Higher',
  ]);
  assert.deepEqual(BOARDS, ['AQA', 'Pearson Edexcel', 'OCR', 'WJEC/Eduqas', 'CCEA', 'SQA']);
  for (const word of [...QUALIFICATIONS, ...BOARDS]) assert.ok(word.length <= 80 && word === word.trim(), word);
});

test('pickFor shows the option a stored word matches, ignoring capitals', () => {
  assert.equal(pickFor('GCSE', QUALIFICATIONS), 'GCSE');
  assert.equal(pickFor('gcse', QUALIFICATIONS), 'GCSE');
  assert.equal(pickFor('as LEVEL', QUALIFICATIONS), 'AS level');
  assert.equal(pickFor('wjec/eduqas', BOARDS), 'WJEC/Eduqas');
  assert.equal(pickFor(' AQA ', BOARDS), 'AQA'); // the label trims it too
});

test('pickFor shows Other for any other words and None for nothing, with no aliases', () => {
  assert.equal(pickFor('Cambridge Nationals', QUALIFICATIONS), OTHER);
  assert.equal(pickFor('Edexcel', BOARDS), OTHER); // only the listed words match, not "Edexcel" for "Pearson Edexcel"
  assert.equal(pickFor('', QUALIFICATIONS), '');
  assert.equal(pickFor('   ', BOARDS), '');
  assert.equal(pickFor(undefined, BOARDS), '');
});

test('educationLabel names the year, then a listed or a typed qualification and board', () => {
  const label = (year, qualification, board) => educationLabel({ year, qualification, board });
  assert.equal(label('year_10', 'GCSE', 'AQA'), 'England; Year 10; Qualification: GCSE; Exam board: AQA');
  assert.equal(label('year_12', 'AS level', ''), 'England; Year 12; Qualification: AS level');
  assert.equal(label('year_11', '', 'WJEC/Eduqas'), 'England; Year 11; Exam board: WJEC/Eduqas');
  assert.equal(
    label('', 'National 5', 'SQA'),
    'England; Year not specified; Qualification: National 5; Exam board: SQA'
  );
  assert.equal(label('year_10', 'Cambridge Nationals', ''), 'England; Year 10; Qualification: Cambridge Nationals');
  assert.equal(label('reception', '  ', ' OCR '), 'England; Reception; Exam board: OCR'); // trimmed, and blank means none
});

test('a form nobody touched sends the old level, as before', () => {
  assert.equal(educationLabel(undefined, 'Years 10 & 11 (GCSE)'), 'Years 10 & 11 (GCSE)');
  assert.equal(educationLabel(null, 'Primary School'), 'Primary School');
});
