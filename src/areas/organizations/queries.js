// The organisation page's reads (Phase 1.51): the members and the invites that admins see, and (Phase 1.52) the people
// the Share dialog lists. They sit in the teacher's query family, so a switch clears them and a change reads them again.
// Area: organizations

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import {
  codeOf,
  getInvites,
  getMembers,
  getPeople,
  getTeacherTab,
  getTeachers,
  refreshSpaces,
} from '../../services/organizationService';
import { getOrgUsage } from '../../services/plansService';
import { sessionGeneration } from '../../services/queryCache';
import { getLastDays } from '../../services/spaceMovesService';
import { anySending } from './inviteRules';

const key = (userId, orgId, kind) => ['teacher', sessionGeneration(), userId, 'organization', orgId, kind];
// The email outbox sends every 5 s, so while an invitation email is "sending…" the invites are read at that pace.
const SENDING_READ_MS = 5000;

// A refusal that means the teacher's role or place has changed (a demoted admin's ADMIN_ONLY, an organisation they've
// left or that was deleted): the spaces are read again, and the page then shows what they can see now.
async function read(call) {
  try {
    return await call();
  } catch (error) {
    if (['ADMIN_ONLY', 'ORG_NOT_FOUND', 'ORGANIZATION_DELETED'].includes(codeOf(error))) void refreshSpaces();
    throw error;
  }
}

/** The members: all of them for an admin, and the admins' names for anyone else (the reply's shape says which). */
export function useMembers(orgId) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, 'members'),
    queryFn: ({ signal }) => read(() => getMembers(orgId, { signal })),
    enabled: Boolean(user?.id && orgId),
  });
}

/**
 * The invites, for admins only: a member's call would be refused. While an email is still sending (Phase 1.66) they're read
 * again every few seconds, so its line turns to "emailed" or "not delivered" by itself.
 */
export function useInvites(orgId, enabled) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, 'invites'),
    queryFn: ({ signal }) => read(() => getInvites(orgId, { signal })),
    enabled: Boolean(user?.id && orgId && enabled),
    refetchInterval: (query) => (anySending(query.state.data) ? SENDING_READ_MS : false),
  });
}

/** The colleagues the Share dialog lists, for any member: names and roles, never emails. Read when the dialog opens. */
export function usePeople(orgId) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, 'people'),
    queryFn: ({ signal }) => read(() => getPeople(orgId, { signal })),
    enabled: Boolean(user?.id && orgId),
  });
}

/** The admin's teacher table: every teacher with their counts here, former ones last. Admins only. */
export function useTeachers(orgId, enabled) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, 'teachers'),
    queryFn: ({ signal }) => read(() => getTeachers(orgId, { signal })),
    enabled: Boolean(user?.id && orgId && enabled),
  });
}

/** Until when each teacher can take back the work they brought: the window that removes one says it. Admins only. */
export function useLastDays(orgId, enabled) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, 'lastDays'),
    queryFn: ({ signal }) => read(() => getLastDays(orgId, { signal })),
    enabled: Boolean(user?.id && orgId && enabled),
  });
}

/** Each member's use of this month in the organisation, for its admins; read only once plans have launched (`enabled`). */
export function useOrgUsage(orgId, enabled) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, 'usage'),
    queryFn: ({ signal }) => read(() => getOrgUsage(orgId, undefined, { signal })),
    enabled: Boolean(user?.id && orgId && enabled),
  });
}

/** One tab of a teacher's pop-up, read when the tab opens (overview, pupils, quizzes or assessments). */
export function useTeacherTab(orgId, teacherId, tab) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(user?.id, orgId, `teacher:${teacherId}:${tab}`),
    queryFn: ({ signal }) => read(() => getTeacherTab(orgId, teacherId, tab, { signal })),
    enabled: Boolean(user?.id && orgId && teacherId),
  });
}
