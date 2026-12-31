// The line at the top of Personal's pages when the teacher's work is in an organisation (Phase 1.58; design.md 3.4): where it
// is, and the way there or back. Settings has "My work" for it, and an organisation's own tab never asks.
// Area: space_moves

import { useLocation } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { follow } from '../assessments/wizardDraft';
import { SpaceNotice } from '../organizations/OtherSpaceNotice';
import { useSpace } from '../organizations/SpaceProvider';
import { SPACES } from '../organizations/words';
import { inSettings } from '../settings/sections';
import { TakeBackButton } from './BringButton';
import { lineOf } from './places';
import { useMoves } from './queries';

function Line() {
  const { switchSpace } = useSpace();
  const { showSnackbar } = useSnackbar();
  const line = lineOf(useMoves().data);
  if (!line) return null;
  const { text, button, to, place } = line;
  if (place)
    return (
      <SpaceNotice button={{ as: TakeBackButton, place }} data-mst="work-line">
        {text}
      </SpaceNotice>
    );
  const go = () =>
    switchSpace(to)
      .then((gone) => gone && follow(to))
      .catch(() => showSnackbar(SPACES.switchFailed, 'error'));
  return (
    <SpaceNotice button={{ children: button, 'data-mst': 'go-to-work', onClick: go }} data-mst="work-line">
      {text}
    </SpaceNotice>
  );
}

export default function WorkLine() {
  const { space } = useSpace();
  const { pathname } = useLocation();
  return space.id || inSettings(pathname) ? null : <Line />;
}
