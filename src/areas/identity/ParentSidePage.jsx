// "Tell us about your child" at /switch/parent (Phase 1.71, design A8): a school person opens their own parent side for the
// first time. Only what's missing is asked; nothing is opened before "Start", and the way back is as easy as the way on.
// Area: identity

import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { hasMode } from '../../services/accountModes';
import { sideHome } from '../../services/sides';
import ChildFields from '../family/child/ChildFields';
import { childProblems } from '../family/child/childRules';
import { afterAdding } from '../family/child/subjectRules';
import { problemWords } from '../family/problemWords';
import { OpenPage } from '../family/ui/Frame';
import { Button, Message, Title } from '../family/ui/parts';
import useProblems, { enterGoesOn } from '../family/ui/useProblems';
import { readDraft } from './signUpDraft';
import { saveDraftChild } from './useSignUp';

/** The first name, for a greeting. */
export const firstName = (user) => (user?.fullName || user?.full_name || '').trim().split(/\s+/)[0];

export default function ParentSidePage() {
  const { user, enableMode } = useAuth();
  const navigate = useNavigate();
  const signedIn = Boolean(useLocation().state?.signedIn); // straight from a sign-in on the parents' page (D8)
  const [child, setChild] = useState(() => ({ childName: '', year: '', ...readDraft() }));
  const { wrong, refs, stop, clear } = useProblems(['name', 'year'], { start: true });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function start(event) {
    event.preventDefault();
    if (busy || stop(childProblems({ name: child.childName, year: child.year }))) return;
    setBusy(true);
    setProblem('');
    try {
      await enableMode('parent');
    } catch (error) {
      setProblem(problemWords(error));
      setBusy(false);
      return;
    }
    // The side is open. If only the child can't be saved, "Add your child" opens, already filled in.
    const id = await saveDraftChild(user, child).catch(() => '');
    navigate(id ? afterAdding(id, child.year) : '/family/add-child', { replace: true });
  }

  if (hasMode(user, 'parent') && !busy) return <Navigate to={sideHome('parent')} replace />;
  return (
    <OpenPage>
      <form className="pa-form" noValidate onSubmit={start} onKeyDown={enterGoesOn}>
        <Title>Tell us about your child</Title>
        <p className="pa-lead">
          {signedIn ? `You’re signed in, ${firstName(user)}. So far you use MySmartTeach for school. ` : ''}
          This is your own parent side. Your school can’t see it. You sign in the same way.
        </p>
        <ChildFields
          name={child.childName}
          year={child.year}
          wrong={wrong}
          refs={refs}
          onChange={(part) => {
            setChild((now) => ({ ...now, ...('name' in part ? { childName: part.name } : part) }));
            clear(Object.keys(part)[0]);
          }}
        />
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" busy={busy} data-mst="open-parent-side">
          Start
        </Button>
        <Button second to={sideHome('teacher')} data-mst="back-to-school">
          {signedIn ? 'Go to my school pages' : 'Back to school'}
        </Button>
      </form>
    </OpenPage>
  );
}
