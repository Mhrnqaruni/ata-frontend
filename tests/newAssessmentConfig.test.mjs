// The new-assessment wizard's submit config and question count (Phase 1.54, #220 and #43): grading starts under the
// name and audience the form shows now, and the page still wires the config and the counts in every place it should.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { questionCount, submitConfig } from '../src/pages/assessments/newAssessmentConfig.js';

// The config the analysis returned: it holds the name sent with the analysis, before the teacher went Back and renamed.
const analysed = {
  assessmentName: 'Fractions test',
  gradingMode: 'teacher',
  sections: [{ questions: [{ id: 'q1' }, { id: 'q2' }] }, { questions: [{ id: 'q3' }] }],
};

test('grading starts under the name and audience the form shows now, with the checked questions untouched', () => {
  const audience = { picked: 'after Back' };
  const state = { assessmentName: 'Fractions test (resit)', audience, config: { ...analysed, audience: null } };
  const sent = submitConfig(state);
  assert.equal(sent.assessmentName, 'Fractions test (resit)');
  assert.equal(sent.audience, audience);
  assert.equal(sent.gradingMode, 'teacher');
  assert.equal(sent.sections, analysed.sections);
  assert.equal(state.config.assessmentName, 'Fractions test'); // read, never changed
});

test('a name that was never changed is sent as it is', () => {
  const sent = submitConfig({ assessmentName: 'Fractions test', audience: null, config: analysed });
  assert.equal(sent.assessmentName, 'Fractions test');
  assert.equal(sent.audience, null);
});

test('questionCount adds up the questions of every section', () => {
  assert.equal(questionCount(analysed), 3);
  assert.equal(questionCount({ sections: [{ questions: [{ id: 'q1' }] }] }), 1);
  assert.equal(questionCount({ sections: [] }), 0);
});

// handleSubmit lives inside the page, so these read its source, as pageNames.test.mjs reads App.jsx.
const read = (file) => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');
const page = await read('pages/assessments/NewAssessmentV2.jsx');
const reading = await read('areas/assessments/useReading.js');
const submit = page.slice(page.indexOf('const handleSubmit'), page.indexOf('const isStepValid'));

test('both new-assessment branches of handleSubmit send submitConfig(state)', () => {
  assert.ok(submit.length > 0, "handleSubmit wasn't found: this test can't read it");
  assert.match(submit, /createAssessmentJobWithManualUploads\(\{\s*config: submitConfig\(state\),/);
  assert.match(submit, /formData\.append\('config', JSON\.stringify\(submitConfig\(state\)\)\)/);
  assert.doesNotMatch(submit, /\.\.\.state\.config, audience: state\.audience/); // the old shape, without the name
});

test('a retry and an answer-key reference still send their own names', () => {
  assert.match(
    submit,
    /JSON\.stringify\(\{\s*\.\.\.state\.config,\s*assessmentName: state\.assessmentName,\s*classId: state\.classId,?\s*\}\)/
  );
  assert.match(
    reading,
    /analysisService\s*\.reference\(\s*id,\s*\{\s*\.\.\.state\.config,\s*assessmentName: state\.assessmentName,/
  );
});

// The wizard's count went with "Questions ready" (Phase 1.64, R5): the list below it shows the questions.
test('the question counts go through plural, so one question reads "1 question"', async () => {
  const files = ['pages/assessments/AssessmentReviewPage.jsx', 'components/assessments/AssessmentAnalytics.jsx'];
  for (const file of files) assert.match(await read(file), /plural\([^\n]*'question'\)/, file);
});
