// Where the teacher's work is, read once and kept with the other stored reads (Phase 1.58; SOT D1): for the offer, "My
// work" and the voucher box. Asked only for who is or was in an organisation, so nobody else has a request more.
// Area: space_moves

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { sessionGeneration } from '../../services/queryCache';
import { getMoves } from '../../services/spaceMovesService';
import { useSpace } from '../organizations/SpaceProvider';
import { offerOf } from './places';

/** GET /api/space-moves: the same from either space, asked at once in an organisation's tab. `options`: useQuery's. */
export function useMoves(options) {
  const { user } = useAuth();
  const shell = useSpace();
  return useQuery({
    queryKey: ['teacher', sessionGeneration(), user?.id, 'spaceMoves'],
    queryFn: () => getMoves(),
    enabled: Boolean(user?.id && (shell?.space?.id || shell?.organization || shell?.wasInOrganization)),
    ...options,
  });
}

/** What the page offers while this tab works in the organisation (offerOf), and whether that isn't known yet. */
export function useOffer() {
  const moves = useMoves();
  const here = Boolean(useSpace()?.space?.id);
  return { waiting: here && moves.isPending, offer: here ? offerOf(moves.data) : null };
}
