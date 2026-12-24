// "Who needs help?" (Phase 1.71, design B10): every child as one big choice, with what waits for each; the one that's on
// has a blue edge and a tick. It appears when Home's one call has answered, so that nothing jumps.
// Area: family

import AddRounded from '@mui/icons-material/AddRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { familyPath } from '../familyPaths';
import { readSeen } from '../newMarks';
import { useFamily } from '../useFamily';
import { Face, InnerPage } from '../ui/Frame';
import { Button, Press, Shape, Title } from '../ui/parts';
import { childLine, otherStep } from './childWords';
import { nextStep } from './nextStep';
import useHome from './useHome';
import './home.css';

export default function ChildrenPage() {
  const { child } = useFamily();
  return child ? <Choose current={child} /> : <Navigate to="/family" replace />;
}

function ChildChoice({ child, on, line }) {
  const End = on ? CheckRounded : ChevronRightRounded;
  return (
    <Press
      className="pa-choice"
      to={familyPath(child.id)}
      data-on={on ? '' : undefined}
      aria-current={on ? 'true' : undefined}
      data-mst="choose-child"
    >
      <Face child={child} />
      <span>
        <span className="pa-choice-title" dir="auto">
          {child.displayName}
        </span>
        {line ? <span className="pa-choice-hint">{line}</span> : null}
      </span>
      <End aria-hidden />
    </Press>
  );
}

function Choose({ current }) {
  const userId = useAuth().user?.id;
  const { children } = useFamily();
  const home = useHome(current.id);
  const opened = (childId) => new Set(readSeen(userId, childId)?.opened ?? []);
  const stepOf = (child) => {
    if (!home.data) return null; // a failed call leaves the names and years: still a way to every child
    if (child.id === current.id) return nextStep(home.data, { opened: opened(child.id) });
    const other = home.data.others?.find((row) => row.id === child.id);
    return other ? otherStep(other, opened(child.id)) : null;
  };
  return (
    <InnerPage>
      <Title>Who needs help?</Title>
      {home.isPending ? (
        <Shape />
      ) : (
        children.map((child) => (
          <ChildChoice
            key={child.id}
            child={child}
            on={child.id === current.id}
            line={childLine(child, stepOf(child))}
          />
        ))
      )}
      <Button second icon={AddRounded} to="/family/add-child" data-mst="add-child-page">
        Add a child
      </Button>
    </InnerPage>
  );
}
