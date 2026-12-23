// The admin panel's reads and writes as React Query hooks, one per owner API route, keyed by their query (SOT-12, SOT-13).
// Every owner call is here, so a path changes in one place; a page keeps its last answer while the next loads.
// Area: owner

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ownerGet, ownerSend } from './ownerApi';

function useOwnerRead(name, path, params = {}, options = {}) {
  return useQuery({
    queryKey: ['owner', name, path, params],
    queryFn: () => ownerGet(path, params),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    retry: (count, error) => count < 1 && error?.response?.status !== 404,
    ...options,
  });
}

export const useOverview = (query) => useOwnerRead('overview', '/overview', query);
export const useAiSummary = (query) => useOwnerRead('ai-summary', '/ai/summary', query);
export const useAiTasks = (query) => useOwnerRead('ai-tasks', '/ai/tasks', query);
export const useAiTask = (kind, id) =>
  useOwnerRead('ai-task', `/ai/tasks/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`);
// AI models (Phase 1.70, design.md §3.1): the 16 jobs, their models and the two AIs, read again every minute while it's open.
export const useAiModels = () => useOwnerRead('ai-models', '/ai-models', {}, { refetchInterval: 60000 });
export const usePrices = (enabled) => useOwnerRead('prices', '/prices', {}, { enabled, staleTime: 600000 });
export const useProblems = (query) => useOwnerRead('problems', '/problems', query);
// System health (Phase 1.69, design.md §3.2): read again every 30 s while it's open, and whenever the window gets focus.
export const useOwnerHealth = () =>
  useOwnerRead('health', '/health', {}, { refetchInterval: 30000, refetchOnWindowFocus: 'always' });
export const useUsers = (query) => useOwnerRead('users', '/users', query);
export const useUser = (id, query) => useOwnerRead('user', `/users/${encodeURIComponent(id)}`, query);
export const useOrganizations = (query) => useOwnerRead('organizations', '/organizations', query);
export const useAssessments = (query) => useOwnerRead('assessments', '/assessments', query);
export const useAssessment = (id) => useOwnerRead('assessment', `/assessments/${encodeURIComponent(id)}`);
export const useReadings = (assessment, result, enabled) =>
  useOwnerRead(
    'readings',
    `/assessments/${encodeURIComponent(assessment)}/answers/${encodeURIComponent(result)}/readings`,
    {},
    { enabled }
  );
export const useSearch = (q) => useOwnerRead('search', '/search', { q }, { enabled: q.trim().length >= 2 });
export const useAccess = (query) => useOwnerRead('access', '/access-events', query);

// Plans and billing (Phase 1.53; SOT-9, SOT-20.12). A detail never shows another account's answer while it loads.
const enc = encodeURIComponent;
const ALONE = { placeholderData: undefined };
export const usePlans = () => useOwnerRead('plans', '/plans');
export const usePlan = (code) => useOwnerRead('plan', `/plans/${enc(code)}`, {}, ALONE);
export const usePlanSettings = () => useOwnerRead('plan-settings', '/plan-settings');
export const useSpaces = (query) => useOwnerRead('spaces', '/spaces', query);
export const useSpace = (id) => useOwnerRead('space', `/spaces/${enc(id)}`, {}, { ...ALONE, enabled: Boolean(id) });
export const useChanges = (query) => useOwnerRead('changes', '/changes', query);
export const useBusiness = (month) => useOwnerRead('business', '/business', { month });
export const useSignups = (query) => useOwnerRead('signups', '/signups', query);
export const useOverFairUse = (query) => useOwnerRead('over-fair-use', '/over-fair-use', query);
export const useBillingProblems = (query) => useOwnerRead('billing-problems', '/billing-problems', query);
// Vouchers (Phase 1.67, SOT-5.1): the list (End access's too with origin=all), and one voucher with its uses.
export const useVouchers = (query) => useOwnerRead('vouchers', '/vouchers', query);
export const useVoucher = (id) => useOwnerRead('voucher', `/vouchers/${enc(id)}`, {}, ALONE);

// A write: mutate({ id, body }), with `id` for the routes that name one. After it works, what the owner has open is
// read again (the promise is returned, so a page can wait for the new answer); a preview changes nothing.
const REFRESHED = [
  'plans',
  'plan',
  'plan-settings',
  'spaces',
  'space',
  'users',
  'changes',
  'business',
  'signups',
  'over-fair-use',
  'billing-problems',
  'vouchers',
  'voucher',
  'ai-models',
  'health',
];
// `refusalToo`: a refusal reads again too, for a write that's refused because someone else changed the same thing.
function useOwnerWrite(route, { refresh = true, refusalToo = false } = {}) {
  const client = useQueryClient();
  const readAgain = () =>
    client.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === 'owner' && REFRESHED.includes(queryKey[1]),
    });
  return useMutation({
    mutationFn: ({ id, body }) => {
      const [method, path] = route(id);
      return ownerSend(method, path, body);
    },
    onSuccess: () => (refresh ? readAgain() : undefined),
    onError: () => {
      if (refusalToo) readAgain(); // not waited for: the dialog says at once why it was refused
    },
  });
}
export const usePreviewPlan = (code) =>
  useOwnerWrite(() => ['POST', `/plans/${enc(code)}/preview`], { refresh: false });
export const useSavePlan = (code) => useOwnerWrite(() => ['PUT', `/plans/${enc(code)}`]);
export const useSaveSettings = () => useOwnerWrite(() => ['PUT', '/plan-settings']);
// What a settings save would record and who a lower amount affects (Phase 1.62, SOT-3): the save's body, no reason.
export const usePreviewSettings = () => useOwnerWrite(() => ['POST', '/plan-settings/preview'], { refresh: false });
// End access (Phase 1.67, SOT-6.2): the check changes nothing; the end reads again what the owner has open.
export const useAccessPreview = () => useOwnerWrite(() => ['POST', '/access/preview'], { refresh: false });
export const useEndAccess = () => useOwnerWrite(() => ['POST', '/access/end']);
export const useSpaceAction = () => useOwnerWrite((id) => ['POST', `/spaces/${enc(id)}/actions`]);
export const useResetLink = () => useOwnerWrite((id) => ['POST', `/users/${enc(id)}/reset-link`]);
// A voucher's writes take no reason: the server writes one into the record, with the code masked (D12, QA Q16).
export const useMakeVoucher = () => useOwnerWrite(() => ['POST', '/vouchers']);
export const useEditVoucher = () => useOwnerWrite((id) => ['PATCH', `/vouchers/${enc(id)}`]);
export const useSwitchVoucher = () => useOwnerWrite((id) => ['POST', `/vouchers/${enc(id)}/switch`]);
// Send by email (S5.2): the answer says who it went to and why any were skipped; the refresh re-reads the room left.
export const useSendVoucher = () => useOwnerWrite((id) => ['POST', `/vouchers/${enc(id)}/send`]);

// AI models (Phase 1.70, design.md §8, need 4): a job's pair of models, which is also how Undo works, and Claude's switch.
export const useSaveAiModel = () => useOwnerWrite((job) => ['PUT', `/ai-models/${enc(job)}`], { refusalToo: true });
export const useSwitchClaude = () => useOwnerWrite(() => ['PUT', '/ai-models/claude'], { refusalToo: true });

// Where a problem's row goes: its task's log, or, for a record with no AI task, its assessment or its owner.
export function problemLink(problem) {
  if (problem.opens === 'assessment') return `/owner/assessments/${encodeURIComponent(problem.task_id)}`;
  if (problem.opens === 'user') return problem.user_id ? `/owner/users/${problem.user_id}` : null;
  return taskLink(problem.task_kind, problem.task_id);
}

export const taskLink = (kind, id) => `/owner/ai/tasks/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
