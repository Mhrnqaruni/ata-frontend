// The quick assessment's preparation steps as its progress panel shows them: each step's title and the job stages it covers,
// and what is happening in it, in words, for the Assessments list.
// Area: assessments

export const STAGES = [
  { title: 'Student pages', doing: 'Reading the papers', stages: ['queued', 'preparing', 'grouping'] },
  {
    title: 'Questions',
    doing: 'Reading the questions',
    stages: ['reading_questions', 'checking_questions', 'checking_coverage'],
  },
  {
    title: 'Answer key',
    doing: 'Writing the model answers',
    stages: ['writing_marking_scheme', 'checking_marking_scheme', 'starting_grading'],
  },
];

/** What a preparation is doing, or what it needs, in words: never its raw step (Phase 1.73, design 3.5). */
export function quickWords({ status, stage, result }) {
  if (status === 'needs_input')
    return result?.kind === 'question_paper_needed' ? 'Needs the question paper' : 'Needs a quick check';
  if (status === 'interrupted') return 'Preparation was interrupted';
  if (status === 'failed') return 'Preparation couldn’t finish';
  if (stage === 'queued') return 'Waiting its turn';
  return STAGES.find((step) => step.stages.includes(stage))?.doing || 'Preparing your assessment';
}
