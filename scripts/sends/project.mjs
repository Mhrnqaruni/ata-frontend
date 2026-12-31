// Reads src/ with a real parser for the check of what the pages send (scripts/sends/): each file's syntax tree with its
// bindings, read only when asked for, what an import names, and who imports a file.
// Area: platform
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import babelTraverse from '@babel/traverse';
import { readSource } from '../maps/source.mjs';

export const traverse = babelTraverse.default ?? babelTraverse;

/** The pages' source under `root`: { files, load(file), fileOf(path), target(from, spec), exportOf(file, name) }. */
export function openProject(root) {
  const { files } = readSource(root, []);
  const loaded = new Map();
  const programs = new WeakMap(); // a file's Program node → its file

  const load = (file) => {
    if (!loaded.has(file)) {
      const ast = parse(fs.readFileSync(path.join(root, file), 'utf8'), { sourceType: 'module', plugins: ['jsx'] });
      let program = null;
      traverse(ast, {
        Program(found) {
          program = found;
          found.stop();
        },
      });
      programs.set(program.node, file);
      loaded.set(file, program);
    }
    return loaded.get(file);
  };

  const fileOf = (nodePath) => programs.get(nodePath.scope.getProgramParent().path.node);

  const target = (from, spec) => {
    if (!spec.startsWith('.')) return null;
    const base = path.posix.join(path.posix.dirname(from), spec);
    return (
      [base, `${base}.jsx`, `${base}.js`, `${base}/index.jsx`, `${base}/index.js`].find(
        (candidate) => files.has(candidate) && /\.(js|jsx)$/.test(candidate)
      ) ?? null
    );
  };

  return { files, load, fileOf, target, exportOf: (file, name) => exportOf({ load, target }, file, name, new Set()) };
}

// What a file exports under `name`: { binding } for one of its own names, { expression } for `export default …` of a
// value, followed through re-exports. Null when the file doesn't export it.
function exportOf(project, file, name, seen) {
  if (seen.has(`${file}:${name}`)) return null;
  seen.add(`${file}:${name}`);
  const program = project.load(file);
  for (const statement of program.get('body')) {
    const found =
      exportIn(project, file, statement, name, seen) ??
      (name !== 'default' && statement.isExportAllDeclaration()
        ? exportOf(project, project.target(file, statement.node.source.value) ?? file, name, seen)
        : null);
    if (found) return found;
  }
  return null;
}

function exportIn(project, file, statement, name, seen) {
  const scope = statement.scope;
  if (statement.isExportDefaultDeclaration()) {
    if (name !== 'default') return null;
    const declaration = statement.get('declaration');
    if (declaration.isIdentifier()) return { binding: scope.getBinding(declaration.node.name) };
    if (declaration.node.id) return { binding: scope.getBinding(declaration.node.id.name) };
    return { expression: declaration };
  }
  if (!statement.isExportNamedDeclaration()) return null;
  const { declaration, source } = statement.node;
  if (declaration) {
    const names = Object.keys(statement.get('declaration').getBindingIdentifiers());
    return names.includes(name) ? { binding: scope.getBinding(name) } : null;
  }
  for (const specifier of statement.node.specifiers) {
    if ((specifier.exported.name ?? specifier.exported.value) !== name) continue;
    const local = specifier.local?.name ?? 'default';
    if (!source) return { binding: scope.getBinding(local) };
    const from = project.target(file, source.value);
    return from ? exportOf(project, from, local, seen) : null;
  }
  return null;
}
