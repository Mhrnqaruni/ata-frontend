// "Add a child" (Phase 1.71, design B10): first name and school year, then that child's Home, or first "What does Mia
// study?" from Year 10 on (C11). It's also the whole of Home for a parent who has no child yet (B2).
// Area: family

import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { clearDraft, readDraft } from '../../identity/signUpDraft';
import ChildFields from '../child/ChildFields';
import { childProblems, saveChildDetails } from '../child/childRules';
import { afterAdding } from '../child/subjectRules';
import { problemWords } from '../problemWords';
import { useFamily } from '../useFamily';
import { InnerPage, PlacePage } from '../ui/Frame';
import { Button, Message, Title } from '../ui/parts';
import useProblems, { enterGoesOn } from '../ui/useProblems';

export default function AddChildPage() {
  const { user } = useAuth();
  const { children } = useFamily();
  const navigate = useNavigate();
  const from = useLocation().state?.from; // 'settings', or else "Who needs help?"
  const first = children.length === 0;
  // The first child: what was typed when signing up, if only the child couldn't be saved then (design A6).
  const [form, setForm] = useState(() => {
    const { childId = crypto.randomUUID(), childName = '', year = '' } = first ? readDraft() : {};
    return { id: childId, name: childName, year };
  });
  const { wrong, refs, stop, clear } = useProblems(['name', 'year'], { start: true });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const change = (part) => {
    setForm((now) => ({ ...now, ...part }));
    clear(Object.keys(part)[0]);
  };

  async function add(event) {
    event.preventDefault();
    if (busy || stop(childProblems(form))) return;
    setBusy(true);
    setProblem('');
    try {
      await saveChildDetails(form, { userId: user.id });
      if (first) clearDraft();
      navigate(afterAdding(form.id, form.year), { replace: true });
    } catch (error) {
      setProblem(problemWords(error));
      setBusy(false);
    }
  }

  const page = (
    <form className="pa-form" noValidate onSubmit={add} onKeyDown={enterGoesOn}>
      <Title>{first ? 'Add your child' : 'Add a child'}</Title>
      <ChildFields
        {...form}
        refs={refs}
        wrong={wrong}
        onChange={change}
        hint="So the questions are not too hard and not too easy."
      />
      {problem ? <Message>{problem}</Message> : null}
      <Button type="submit" busy={busy} data-mst="add-child">
        Add
      </Button>
    </form>
  );
  if (first) return <PlacePage place="home">{page}</PlacePage>;
  if (from === 'settings') return <InnerPage from="settings">{page}</InnerPage>;
  return <InnerPage backTo="/family/children">{page}</InnerPage>;
}
