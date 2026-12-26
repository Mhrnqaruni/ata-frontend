// A child's own page in the parents' Settings (Phase 1.71, design B10 and C11): first name and school year; "What Mia
// studies" and "What's hard for Mia", each a page of its own; and "Remove", which asks first and says what stays.
// Area: family

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import ChildFields from '../child/ChildFields';
import { childProblems, saveChildDetails } from '../child/childRules';
import { asksSubjects, subjectsLine } from '../child/subjectRules';
import { familyApi, familyKeys } from '../familyApi';
import { childSettingsPath } from '../familyPaths';
import { queryClient, sessionGeneration } from '../../../services/queryCache';
import { problemWords } from '../problemWords';
import { useFamily } from '../useFamily';
import { Face, InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Quiet, QuietLinks, Row, Rows, Title } from '../ui/parts';
import useProblems from '../ui/useProblems';
import Ask from '../ui/Ask';
import { hardLine } from './hardRules';
import { useJustSaved } from './useSaveFirst';
import './settings.css';

const SETTINGS = '/family/settings';

export default function ChildPage() {
  const { child } = useFamily();
  return child ? <ChildForm key={child.id} child={child} /> : null;
}

function ChildForm({ child }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ id: child.id, name: child.displayName, year: child.gradeLevel ?? '' });
  const { wrong, refs, stop, clear } = useProblems(['name', 'year']);
  const [state, setState] = useState(''); // '', 'saving' or 'saved'
  const [problem, setProblem] = useState('');
  const [asking, setAsking] = useState(false);
  const name = child.displayName;
  const change = (part) => {
    setForm((now) => ({ ...now, ...part }));
    clear(Object.keys(part)[0]);
    setState('');
  };

  async function save(event) {
    event.preventDefault();
    if (state === 'saving' || stop(childProblems(form))) return;
    setState('saving');
    setProblem('');
    try {
      await saveChildDetails(form, { userId: user.id, edit: true });
      setState('saved');
    } catch (error) {
      setProblem(problemWords(error));
      setState('');
    }
  }

  async function remove() {
    await familyApi.removeChild(child.id);
    await queryClient.invalidateQueries({ queryKey: familyKeys.children(sessionGeneration(), user.id) });
    navigate(SETTINGS, { replace: true });
  }

  return (
    <InnerPage from="settings">
      <form className="pa-form" noValidate onSubmit={save}>
        <div className="pa-child-head">
          <Face child={child} />
          <Title tab="Your child">
            <span dir="auto">{name}</span>
          </Title>
        </div>
        <ChildFields {...form} label="First name" refs={refs} wrong={wrong} onChange={change} />
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" second busy={state === 'saving'} data-mst="save-child">
          {state === 'saved' ? 'Saved ✓' : 'Save'}
        </Button>
      </form>
      <Better child={child} />
      <QuietLinks>
        <Quiet plain onClick={() => setAsking(true)}>
          Remove {name}
        </Quiet>
      </QuietLinks>
      <Ask
        open={asking}
        title={`Remove ${name}?`}
        stay={`Keep ${name}`}
        go={`Remove ${name}`}
        onStay={() => setAsking(false)}
        onGo={remove}
      >
        {name}’s pages go away, and you won’t see them any more. What you made stays saved with us. If you want us to
        delete it, write to us.
      </Ask>
    </InnerPage>
  );
}

/** What makes the questions better: one row for each page of its own. "Saved." stands here when one was saved. */
function Better({ child }) {
  const saved = useJustSaved(child.id);
  return (
    <section className="pa-part">
      <h2 className="pa-h2">For better questions</h2>
      <Rows>
        {asksSubjects(child.gradeLevel) ? (
          <Row
            title={`What ${isolated(child.displayName)} studies`}
            small={subjectsLine(child.subjects)}
            to={childSettingsPath(child.id, 'subjects')}
            state={{ listBelow: true }}
            data-mst="child-subjects"
          />
        ) : null}
        <Row
          title={`What’s hard for ${isolated(child.displayName)}`}
          small={hardLine(child)}
          to={childSettingsPath(child.id, 'hard')}
          state={{ listBelow: true }}
          data-mst="child-hard"
        />
      </Rows>
      {saved ? <Message kind="good">Saved.</Message> : null}
    </section>
  );
}
