// The marks of a test with something serious in it, after "Mark it now" (Phase 1.71's follow-up, D74): not a word that the
// child wrote, nor one about it. Whoever holds the phone may be the one who hurts.
// Area: family

import Head from '../result/Head';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Quiet, QuietLinks } from '../ui/parts';
import ResultQuestions from './ResultQuestions';
import { testView } from './resultRules';

export default function QuietResult({ state, child, views }) {
  const { test, marking } = state;
  const { percent, title, lines, rows } = testView(state, child.displayName);
  const name = isolated(child.displayName);
  return (
    <InnerPage backTo={views.own}>
      <Head
        percent={percent}
        title={title}
        tab="The test’s result"
        lines={lines}
        about={{ kind: 'test', title: test.title, at: marking.createdAt }}
      />
      <p className="pa-lead">
        We don’t show here what {name} wrote. Anyone who uses this phone could read it. Please ask {name}.
      </p>
      <ResultQuestions rows={rows} child={child} closed={views.closed} />
      {views.last ? null : (
        <QuietLinks>
          <Quiet onClick={() => views.open('again')} data-mst="test-again">
            Do this test again
          </Quiet>
        </QuietLinks>
      )}
      <p className="pa-small pa-made-by">A computer (AI) marked this, not a teacher. It can make mistakes.</p>
    </InnerPage>
  );
}
