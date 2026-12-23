// The owner panel's navigation (Phase 1.53, design merge 6 finding 6-2): it fits a laptop, with Needs attention under
// Overview and Plan settings reached from Plans, and Plans stays the current item on Plan settings.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// sections.js as written, with MUI's icons as stand-ins.
const bundle = await build({
  entryPoints: ['src/areas/owner/sections.js'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'icons',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: 'export default function Icon() {}' }));
      },
    },
  ],
});
const { FOOT_SECTIONS, OWNER_SECTIONS, isCurrent } = await import(
  `data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`
);
const texts = (group) => group.items.map((item) => item.text);
const all = OWNER_SECTIONS.flatMap((group) => group.items);

test('Needs attention sits under Overview, and Billing has no Plan settings item of its own', () => {
  // Phase 1.69 (design.md §3.1): System health goes third in the first group.
  assert.deepEqual(texts(OWNER_SECTIONS[0]), ['Overview', 'Needs attention', 'System health']);
  assert.equal(OWNER_SECTIONS[0].label, null);
  const billing = OWNER_SECTIONS.find((group) => group.label === 'Billing');
  // Phase 1.67 (design.md §3.6): Vouchers comes after Plans.
  assert.deepEqual(texts(billing), [
    'Plans',
    'Vouchers',
    'Business',
    'Sign-ups to check',
    'Low on credits',
    'Billing problems',
  ]);
  assert.equal(
    all.some((item) => item.text === 'Plan settings'),
    false
  );
  assert.deepEqual(
    FOOT_SECTIONS.map((item) => item.text),
    ['Owner actions', 'Access record']
  );
});

test('the scrolling nav is fourteen items: eleven after the fix, Vouchers, System health and AI models (Phase 1.70)', () => {
  assert.equal(all.length, 14);
  assert.equal(new Set(all.map((item) => item.path)).size, 14, 'no two items share an address');
  const usage = OWNER_SECTIONS.find((group) => group.label === 'Usage');
  assert.deepEqual(texts(usage), ['Assessments', 'AI use', 'AI models']);
});

test('Plans is the current item on its own pages and on Plan settings, and nothing else is', () => {
  const plans = all.find((item) => item.text === 'Plans');
  assert.equal(isCurrent('/owner/plans', plans), true);
  assert.equal(isCurrent('/owner/plans/teacher_pro', plans), true);
  assert.equal(isCurrent('/owner/plan-settings', plans), true);
  assert.equal(isCurrent('/owner/business', plans), false);
  const current = (pathname) => all.filter((item) => isCurrent(pathname, item)).map((item) => item.text);
  assert.deepEqual(current('/owner/plan-settings'), ['Plans']);
  assert.deepEqual(current('/owner'), ['Overview'], 'Overview only on its own address');
  assert.deepEqual(current('/owner/problems'), ['Needs attention']);
  assert.deepEqual(current('/owner/health'), ['System health']);
  assert.deepEqual(current('/owner/ai/tasks/quiz_ai/1'), ['AI use']);
  assert.deepEqual(current('/owner/ai-models'), ['AI models'], "it isn't a page under AI use");
  assert.deepEqual(current('/owner/users/abc'), ['Users']);
  assert.deepEqual(current('/owner/organizations/org-1'), ['Organizations']);
  assert.deepEqual(current('/owner/over-fair-use'), ['Low on credits'], 'the old address, renamed (design §3.19)');
  assert.deepEqual(current('/owner/vouchers'), ['Vouchers']);
  assert.deepEqual(current('/owner/vouchers/3f9c2a1b'), ['Vouchers'], "a voucher's page keeps Vouchers current");
});
