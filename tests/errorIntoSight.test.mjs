// An error message that brings the page to itself, because the button that failed may stand far below it (Phase 1.73,
// Quick): once for each new error, also when the same words come a second time, and never on the other pages.
// Area: platform
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import { act, create } from 'react-test-renderer';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const dir = await mkdtemp(path.join(process.cwd(), '.error-into-sight-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
const standIns = {
  '@mui/material': `import React, { forwardRef } from 'react';
    export const Alert = forwardRef(({ children }, ref) => React.createElement('div', { ref, role: 'alert' }, children));`,
  './ErrorReference': 'export default () => null;',
};
await build({
  entryPoints: ['src/components/common/ErrorAlert.jsx'],
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  external: ['react', 'react/*'],
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        const known = (id) => id in standIns;
        build.onResolve({ filter: /./ }, ({ path: id }) =>
          known(id) ? { path: id, namespace: 'stand-in' } : undefined
        );
        build.onLoad({ filter: /./, namespace: 'stand-in' }, ({ path: id }) => ({
          contents: standIns[id],
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
  outfile,
});
const { default: ErrorAlert } = await import(pathToFileURL(outfile));

/** Shows these errors one after the other in the same place, and says how often the page was brought to the message. */
async function moves(errors, props) {
  const calls = [];
  const box = { scrollIntoView: (how) => calls.push(how) };
  let page;
  for (const error of errors) {
    const alert = React.createElement(ErrorAlert, { error, ...props });
    await act(async () => {
      if (page) page.update(alert);
      else page = create(alert, { createNodeMock: () => box });
    });
    assert.deepEqual(page.toJSON().children, [error.message]);
  }
  await act(async () => page.unmount());
  return calls;
}

test('each new error comes into the middle of the window, the same words a second time too', async () => {
  const refused = () => ({ message: 'Empty files cannot be uploaded.' });
  const middle = { block: 'center' };
  assert.deepEqual(await moves([refused()], { intoSight: true }), [middle]);
  assert.deepEqual(await moves([refused(), refused()], { intoSight: true }), [middle, middle]);
});

test('the page stays where it is while nothing new went wrong, and wherever nobody asked for it', async () => {
  const same = { message: 'Upload did not finish.' };
  assert.equal((await moves([same, same, same], { intoSight: true })).length, 1);
  assert.equal((await moves([same], {})).length, 0);
});
