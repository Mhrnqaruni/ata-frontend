// The frontend's 15 areas (the backend's module names, with platform as the shared area) and the header
// check. A file's header is the single source of its area. Adding an area is a deliberate edit here.

export const AREAS = [
  { name: 'identity', description: 'Sign-in, registration, the signed-in user, account modes and account settings.' },
  { name: 'academics', description: 'Classes, students, rosters, student tags and activity names.' },
  {
    name: 'assessments',
    description:
      'AI-marked assessments: the new-assessment wizard, uploads, grading review, results, quick assessments and the public report.',
  },
  {
    name: 'quizzes',
    description:
      "Quizzes (src/areas/quizzes/): the library, editor, live and homework runs, the pupils' screens and results; today's pages in pages/quizzes/ until each is replaced.",
  },
  { name: 'chat', description: 'The data chatbot: its page, floating window, messages and charts.' },
  {
    name: 'ai_tools',
    description:
      'The AI teaching tools (question, slide and rubric generators), the curriculum library and saved generations.',
  },
  {
    name: 'organizations',
    description: 'Organisations: the space switcher, creating and running one, its members, invite links and joining.',
  },
  {
    name: 'space_moves',
    description: "Bringing a teacher's own work into their organisation: the window, its questions, words and calls.",
  },
  {
    name: 'shared_library',
    description:
      "An organisation's shared library: its files page, adding and sharing a file, and the picker that imports a file's questions into a quiz.",
  },
  {
    name: 'settings',
    description:
      "The teacher's Settings page (account, plan and billing, usage, organisation, appearance), plan limits and notices, the terms check and the password-reset page.",
  },
  { name: 'parent', description: 'Parent accounts and their links to children.' },
  {
    name: 'family',
    description: 'Parent mode for a child (/family): topics, materials, activities, chats and dictation.',
  },
  { name: 'analytics', description: 'The home dashboard, its performance charts, and assessment analytics.' },
  {
    name: 'owner',
    description:
      "The owner's admin panel (/owner): its sign-in, users, assessments, AI use, problems, search and access record.",
  },
  {
    name: 'platform',
    description:
      'Shared code: the app shell and routes, theme, utilities, generic components and hooks, the API client and the query cache.',
  },
];

const AREA_NAMES = AREAS.map((area) => area.name);

// 1-2 purpose lines of at least 10 characters, then the Area line (SOT-4).
const JS_HEADER = /^(?:\/\/ (?!Area:)\S.{9,}\n){1,2}\/\/ Area: ([a-z_]+)\n/;
const CSS_HEADER = /^(?:\/\* (?!Area:)\S.{9,} \*\/\n){1,2}\/\* Area: ([a-z_]+) \*\/\n/;

/**
 * Reads a file's header: { area, purpose }. The area is null when the header is missing or wrong,
 * and each problem is pushed onto `problems`.
 */
export function readHeader(file, text, problems) {
  const isCss = file.endsWith('.css');
  const match = (isCss ? CSS_HEADER : JS_HEADER).exec(text);
  if (!match) {
    const shape = isCss ? '"/* <purpose> */", then "/* Area: <name> */"' : '"// <purpose>", then "// Area: <name>"';
    problems.push(`${file}: missing or malformed header (1-2 purpose lines ${shape})`);
    return { area: null, purpose: '' };
  }
  const area = match[1];
  // The matched text ends with the Area line and a newline; the lines before it are the purpose.
  const purpose = match[0]
    .split('\n')
    .slice(0, -2)
    .map((line) => (isCss ? line.slice(3, -3) : line.slice(3)))
    .join(' ');
  const known = AREA_NAMES.includes(area);
  if (!known) problems.push(`${file}: unknown area "${area}" (use one of ${AREA_NAMES.join(', ')})`);
  const folder = /^src\/areas\/([^/]+)\//.exec(file)?.[1];
  if (folder && folder !== area) problems.push(`${file}: says "Area: ${area}" but sits in src/areas/${folder}/`);
  return { area: known ? area : null, purpose };
}
