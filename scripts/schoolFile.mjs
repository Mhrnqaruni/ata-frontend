// How the build divides the pages into files (Phase 1.71). The teacher's frame and the pages behind the menu lay in the
// app's first file, and a parent loaded them too. Now they are one file of their own, "school". Left to itself the build
// would cut them into about 90 small ones, and a phone needs time for each, also when it has them all already.
// The build stops when the first file or a parent's page would load the school's file.
const START = /\/src\/(components\/common\/TeacherShell|pages\/(Home|Classes|Students|AITools|Assessments))\.jsx$/;
const PARENTS = /\/src\/areas\/(family\/|identity\/Parent)/;
const MUI = /\/@mui\/material\/(esm\/)?index\.js$/;
const MUI_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']@mui\/material["']/g;

export function schoolFile() {
  const files = new Map(); // module: the name of its file; the build places every other module itself
  return {
    name: 'school-file',
    apply: 'build',

    buildEnd(error) {
      if (error) return;
      const info = (id) => this.getModuleInfo(id);
      const all = [...this.getModuleIds()];
      const mui = all.find((id) => MUI.test(id));
      const parts = new Map(info(mui).importedIds.map((id) => [id.split('/').at(-2), id])); // Box: …/Box/index.js
      // Everybody imports from MUI's list of all its parts, so only the parts that a module names count.
      const named = (id) =>
        [...info(id).code.matchAll(MUI_IMPORT)]
          .flatMap(([, names]) => names.split(','))
          .map((name) => name.trim().split(/\s/)[0])
          .filter(Boolean)
          .map((name) => parts.get(name) ?? parts.get('styles'));
      // The pages given and everything that comes with them.
      const reach = (pages) => {
        const seen = new Set(pages);
        for (const id of seen) {
          for (const next of info(id)?.importedIds ?? []) {
            for (const module of next === mui ? named(id) : [next]) seen.add(module);
          }
        }
        return seen;
      };

      const start = all.filter((id) => START.test(id));
      if (start.length !== 6) this.error(`scripts/schoolFile.mjs: ${start.length} of the menu's 6 pages found`);
      const lazy = new Set(all.flatMap((id) => info(id).dynamicallyImportedIds));
      const parents = reach([...lazy].filter((id) => PARENTS.test(id)));
      files.clear();
      for (const id of reach(start)) files.set(id, parents.has(id) ? 'both' : 'school');
      for (const id of reach(all.filter((module) => info(module).isEntry))) files.set(id, 'index');
      files.set(mui, 'school'); // with the parts that only later pages of the school use
    },

    outputOptions: (options) => ({ ...options, manualChunks: (id) => files.get(id) }),

    generateBundle(_options, bundle) {
      const school = Object.values(bundle).find((file) => file.name === 'school').fileName;
      const loaded = (name) => {
        const seen = new Set([name]);
        for (const file of seen) for (const next of bundle[file]?.imports ?? []) seen.add(next);
        return seen;
      };
      for (const file of Object.values(bundle)) {
        const everyones = file.isEntry || PARENTS.test(file.facadeModuleId ?? '');
        if (everyones && loaded(file.fileName).has(school)) this.error(`${file.name} would load the school's file`);
      }
    },
  };
}
