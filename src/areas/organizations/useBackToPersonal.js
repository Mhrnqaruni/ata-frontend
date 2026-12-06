// Out of the organisation and back in Personal's Home, with a snackbar (Phase 1.51 S4.3; Phase 1.52 S4.4): after the teacher
// leaves it, or an admin deletes it. From Personal there is no space to switch, so the page just goes Home.
// Area: organizations

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { refreshSpaces } from '../../services/organizationService';
import { useSpace } from './SpaceProvider';

/** Returns go(message): switches to Personal and its Home, with the message shown there. */
export default function useBackToPersonal() {
  const { switchSpace } = useSpace();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  return useCallback(
    async (message) => {
      const switched = await switchSpace(null, { to: '/', message });
      if (switched) return;
      navigate('/');
      showSnackbar(message, 'success');
      await refreshSpaces();
    },
    [switchSpace, showSnackbar, navigate]
  );
}
