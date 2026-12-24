// The parents' form (Phase 1.71, design A5): what it's for, who you are, who your child is, and the terms. What's typed is
// kept for an hour, so nothing is lost by a reload or by going back; the password comes on the next page.
// Area: identity

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import { formPath, signInAs } from '../../services/sides';
import ChildFields from '../family/child/ChildFields';
import { childProblems } from '../family/child/childRules';
import { OpenPage } from '../family/ui/Frame';
import { EmailField, Field, Tick } from '../family/ui/fields';
import { Button, Message, Quiet, QuietLinks, Title } from '../family/ui/parts';
import useProblems, { enterGoesOn } from '../family/ui/useProblems';
import { emailProblem, sendRefusal } from './refusals';
import useEntry from './useEntry';
import useRetryOnline from './useRetryOnline';
import useSignUp from './useSignUp';
import { FREE, NO_INTERNET, PRIVACY, TERMS } from './words';
import './parentForm.css';

const FIELDS = ['name', 'email', 'child', 'year', 'terms'];
const NewTab = (props) => <a target="_blank" rel="noopener noreferrer" {...props} />;

/** What's missing on the form, by field. */
function problemsOf({ name, email, childName, year, terms }) {
  const child = childProblems({ name: childName, year });
  return {
    name: name.trim() ? '' : 'Type your first name.',
    email: emailProblem(email),
    child: child.name,
    year: child.year,
    terms: terms ? '' : 'Tick the box to go on.',
  };
}

export default function ParentFormPage() {
  const navigate = useNavigate();
  const { ready, search } = useEntry();
  const { answers, change, emails, sendCode } = useSignUp('parent');
  const { wrong, refs, stop, clear } = useProblems(FIELDS, { start: ready });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const answer = (field) => (event) => {
    change({ [field]: event.target.value });
    clear(field);
  };

  async function next(event) {
    event?.preventDefault();
    if (busy || stop(problemsOf(answers))) return;
    setBusy(true);
    setProblem('');
    try {
      if (emails.on || (await emails.refresh())) await sendCode();
      navigate(`${formPath('parent')}/code`);
      return;
    } catch (error) {
      const refusal = sendRefusal(error);
      if (refusal.off) return void navigate(`${formPath('parent')}/code`);
      if (refusal.email) stop({ email: refusal.email });
      else setProblem(refusal.top);
    }
    setBusy(false);
  }
  useRetryOnline(problem === NO_INTERNET, next);

  if (!ready) return null;
  return (
    <OpenPage>
      <Link className="pa-back pa-back-in" to={{ pathname: '/register', search }} data-mst="back">
        <ArrowBackRounded aria-hidden />
        Back
      </Link>
      <form className="pa-form pa-any" noValidate onSubmit={next} onKeyDown={enterGoesOn}>
        <Title>Get started</Title>
        <p className="pa-lead">Take a photo of homework. We check it, and you see what to say to your child.</p>
        <p className="pa-free">
          <CheckCircleRounded aria-hidden />
          <span>{FREE}</span>
        </p>
        <h2 className="pa-h2">You</h2>
        <Field
          label="Your first name"
          name="given-name"
          autoComplete="given-name"
          autoCapitalize="words"
          maxLength={120}
          value={answers.name}
          wrong={wrong.name}
          inputRef={refs.name}
          onChange={answer('name')}
        />
        <EmailField
          label="Your email"
          name="email"
          autoComplete="email"
          value={answers.email}
          wrong={wrong.email}
          inputRef={refs.email}
          onChange={answer('email')}
        />
        <h2 className="pa-h2" style={{ marginTop: 8 }}>
          Your child
        </h2>
        <ChildFields
          yearLabel="Which year is your child in?"
          name={answers.childName}
          year={answers.year}
          wrong={{ name: wrong.child, year: wrong.year }}
          refs={{ name: refs.child, year: refs.year }}
          onChange={(part) => {
            change('name' in part ? { childName: part.name } : part);
            clear('name' in part ? 'child' : 'year');
          }}
        />
        <p className="pa-small">More than one child? You can add them later.</p>
        <Tick
          name="terms"
          checked={answers.terms}
          wrong={wrong.terms}
          inputRef={refs.terms}
          onChange={(event) => {
            change({ terms: event.target.checked });
            clear('terms');
          }}
        >
          I agree to the <NewTab href={TERMS}>Terms</NewTab> and the <NewTab href={PRIVACY}>Privacy notice</NewTab>
        </Tick>
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" busy={busy} data-mst="sign-up-next">
          Next
        </Button>
        {emails.on ? (
          <p className="pa-small" style={{ textAlign: 'center' }}>
            Then we send a code to your email.
          </p>
        ) : null}
      </form>
      <QuietLinks>
        <Quiet to={signInAs('parent', search)} data-mst="have-account">
          I have an account
        </Quiet>
      </QuietLinks>
    </OpenPage>
  );
}
