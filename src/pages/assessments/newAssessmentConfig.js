// What the new-assessment wizard sends when grading starts, and the question count it shows (Phase 1.54, #220, #43).
// The name and audience come from the form as it is now, so a rename after Back reaches the assessment.
// Area: assessments

// The config of a new assessment: the checked questions, under the name and audience the form shows now.
export const submitConfig = (state) => ({
  ...state.config,
  assessmentName: state.assessmentName,
  audience: state.audience,
});

// How many questions the checked paper holds, across its sections.
export const questionCount = (config) =>
  config.sections.reduce((count, section) => count + section.questions.length, 0);
