// The papers of a test before they go out (Phase 1.71's follow-up, C9): the test for the child, which has no answers on
// it, the answers for the parent, and the result.
// Area: family

import ResultPaperPage from '../paper/ResultPaper';
import SharePage from '../paper/SharePage';
import { answersPaper, testPaper } from '../paper/TestPaper';
import { sheetOfTest } from '../paper/resultSheet';
import { isolated } from '../ui/inSentence';
import { TEST } from './testName';
import { backToTest } from './testWords';

export const PrintPage = ({ activity, child, views }) => (
  <SharePage
    make={() => testPaper({ activity, child })}
    title={`The ${TEST.word}`}
    lead={(pages) => `${pages}. There are no answers on it.`}
    where={{ backTo: views.own, backWords: backToTest(isolated(child.displayName)) }}
  />
);

export const AnswersPage = ({ activity, child, views }) => (
  <SharePage
    make={() => answersPaper({ activity, child })}
    title="The answers"
    lead={(pages) => `${pages}, for you. Don’t show them to ${isolated(child.displayName)} before the ${TEST.word}.`}
    where={{ backTo: views.own }}
  />
);

export const SharedResult = ({ state, child, views }) => (
  <ResultPaperPage sheet={sheetOfTest(state, child)} child={child} backTo={views.own} />
);
