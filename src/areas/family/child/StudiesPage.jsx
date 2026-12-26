// "What does Mia study?" right after a child of Year 10 to 13 was added (follow-up, design C11): "Save" or "Later", and
// on to the child's Home. Nobody is asked a second time.
// Area: family

import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { familyPath } from '../familyPaths';
import { problemWords } from '../problemWords';
import { useFamily } from '../useFamily';
import { OpenPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import { saveChildPart } from './childRules';
import { asksSubjects } from './subjectRules';
import SubjectTicks from './SubjectTicks';
import useSubjects from './useSubjects';

export default function StudiesPage() {
  const { child } = useFamily();
  if (!child) return null;
  if (!asksSubjects(child.gradeLevel)) return <Navigate to={familyPath(child.id)} replace />;
  return <Studies key={child.id} child={child} />;
}

function Studies({ child }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const subjects = useSubjects(child);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const home = familyPath(child.id);

  async function save() {
    if (busy || subjects.tooMany) return;
    setBusy(true);
    setProblem('');
    try {
      await saveChildPart(child.id, { subjects: subjects.chosen }, user.id);
    } catch (error) {
      setProblem(problemWords(error));
      setBusy(false);
      return;
    }
    navigate(home, { replace: true });
  }

  const wrong = subjects.tooMany || problem;
  return (
    <OpenPage>
      <Title tab="Subjects">What does {isolated(child.displayName)} study?</Title>
      <p className="pa-lead">{subjects.lead}</p>
      <SubjectTicks subjects={subjects} />
      {wrong ? <Message>{wrong}</Message> : null}
      <Button busy={busy} onClick={save} data-mst="save-subjects">
        Save
      </Button>
      <QuietLinks>
        <Quiet plain to={home} replace data-mst="later">
          Later
        </Quiet>
      </QuietLinks>
      <p className="pa-small">You can change this in Settings.</p>
    </OpenPage>
  );
}
