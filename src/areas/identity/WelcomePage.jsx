// The parents' welcome (Phase 1.71, design A3), for links from outside: what it's for in three short lines, then the
// two ways on.
// Area: identity

import ChatBubbleRounded from '@mui/icons-material/ChatBubbleRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import PhotoCameraRounded from '@mui/icons-material/PhotoCameraRounded';
import { formPath, signInAs } from '../../services/sides';
import { OpenPage } from '../family/ui/Frame';
import { Button, Quiet, QuietLinks, Title } from '../family/ui/parts';
import useEntry from './useEntry';
import { FREE } from './words';

const LINES = [
  [PhotoCameraRounded, 'Take a photo', 'of the homework'],
  [ChatBubbleRounded, 'See what to say', 'to your child, in easy words'],
  [CheckRounded, 'Practise together', 'until it’s easy'],
];

export default function WelcomePage() {
  const { ready } = useEntry();
  if (!ready) return null;
  return (
    <OpenPage>
      <Title centre>Help your child with homework</Title>
      <ol className="pa-three">
        {LINES.map(([Icon, what, rest]) => (
          <li key={what}>
            <Icon aria-hidden />
            <span>
              <b>{what}</b> {rest}
            </span>
          </li>
        ))}
      </ol>
      <Button to={formPath('parent')} data-mst="get-started">
        Get started
      </Button>
      <Button second to="/login" data-mst="have-account">
        I have an account
      </Button>
      <p style={{ textAlign: 'center' }}>{FREE}</p>
      <QuietLinks>
        <Quiet to={signInAs('teacher')} data-mst="i-am-a-teacher">
          I’m a teacher
        </Quiet>
      </QuietLinks>
    </OpenPage>
  );
}
