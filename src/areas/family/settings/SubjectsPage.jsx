// "What does Mia study?" in the parents' Settings (follow-up, design C11), opened from the child's page or from "Books":
// "Save" leads back where she came from. Years 10 to 13 only.
// Area: family

import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { saveChildPart } from '../child/childRules';
import { asksSubjects } from '../child/subjectRules';
import SubjectTicks from '../child/SubjectTicks';
import useSubjects from '../child/useSubjects';
import { childSettingsPath, familyPath } from '../familyPaths';
import { useFamily } from '../useFamily';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Button, Message, Title } from '../ui/parts';
import SaveFirst from './SaveFirst';
import useSaveFirst, { justSaved } from './useSaveFirst';
import './settings.css';

export default function SubjectsPage() {
  const { child } = useFamily();
  if (!child) return null;
  if (!asksSubjects(child.gradeLevel)) return <Navigate to={childSettingsPath(child.id)} replace />;
  return <SubjectsForm key={child.id} child={child} />;
}

function SubjectsForm({ child }) {
  const { user } = useAuth();
  const { state } = useLocation();
  const [fromBooks] = useState(() => state?.from === 'library');
  const up = fromBooks ? familyPath(child.id, 'books') : childSettingsPath(child.id);
  const subjects = useSubjects(child);
  const leaving = useSaveFirst({
    changed: subjects.changed,
    up,
    check: () => subjects.tooMany,
    async save({ back }) {
      await saveChildPart(child.id, { subjects: subjects.chosen }, user.id);
      if (back && !fromBooks) justSaved(child.id);
    },
  });
  const wrong = subjects.tooMany || (leaving.asking ? '' : leaving.problem);
  const foot = (
    <footer className="pa-foot pa-save">
      {wrong ? <Message>{wrong}</Message> : null}
      <Button busy={leaving.busy} onClick={leaving.saveAndLeave} data-mst="save-subjects">
        Save
      </Button>
    </footer>
  );
  return (
    <>
      <InnerPage from="settings" backTo={up} backWords={fromBooks ? 'Back' : child.displayName} foot={foot}>
        <Title tab="Subjects">What does {isolated(child.displayName)} study?</Title>
        <p className="pa-lead">{subjects.lead}</p>
        <SubjectTicks subjects={subjects} />
      </InnerPage>
      <SaveFirst leaving={leaving} />
    </>
  );
}
