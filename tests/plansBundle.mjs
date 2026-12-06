// Bundles the plans work's pure modules for the node tests (Phase 1.53): the file as written, with stand-ins for the API
// client and the query cache, so a service's readers run without a browser. Not a test itself.
// Area: settings
import { build } from 'esbuild';

const STAND_INS = {
  // `post` notes each call in globalThis.apiCalls, so a test can check the path and body a service sent.
  api: `export default {
    get: async () => ({ data: {} }),
    post: async (url, body) => {
      globalThis.apiCalls = [...(globalThis.apiCalls ?? []), ['post', url, body]];
      return { data: {} };
    },
  };`,
  queryCache: 'export const sessionGeneration = () => 1; export const invalidateTeacher = async () => {};',
};

/** `entry` is the module text to bundle, such as "export * from './src/areas/settings/sections.js';". */
export async function bundleOf(entry) {
  const bundle = await build({
    stdin: { contents: entry, resolveDir: process.cwd() },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          b.onResolve({ filter: /(^|\/)(api|queryCache)$/ }, (args) => ({
            path: args.path.split('/').pop(),
            namespace: 'stand-in',
          }));
          b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: STAND_INS[args.path] }));
        },
      },
    ],
  });
  return import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
}
