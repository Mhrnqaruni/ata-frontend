// "Practise" (Phase 1.71 and its follow-up, design B7, C6): a quiz and a test are the two halves of one page; cards, a
// story and a mind map each have a small one. The page that waits for it is the thing's own.
// Area: family

import { Navigate, useParams } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { useFamily } from '../useFamily';
import { ICONS } from './icons';
import OtherKind from './OtherKind';
import { kindAt, TEST_KEY } from './practiseKinds';
import QuizOrTest from './QuizOrTest';

export default function PractisePage() {
  const { kind: key = '' } = useParams();
  const { child } = useFamily();
  const made = kindAt(key);
  if (made) return <OtherKind key={`${child.id}.${key}`} child={child} made={made} icon={ICONS[key]} />;
  if (key && key !== TEST_KEY) return <Navigate to={familyPath(child.id, 'practise')} replace />;
  return <QuizOrTest key={child.id} child={child} half={key} />;
}
