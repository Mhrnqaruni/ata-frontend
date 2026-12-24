// The shared library with no UI (Phase 1.52 S4.5; design §3.3 and §5; SOT-3): how a file is read from the server's reply,
// how it reads in a row, what can be done with it, what an upload says and the service's calls.
// Area: shared_library
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The library modules as written, with a stand-in for the API client that records each call.
const standIns = {
  api: `const call = (method) => (url, ...rest) => globalThis.__api(method, url, ...rest);
  export default { get: call('get'), post: call('post'), patch: call('patch'), delete: call('delete') };`,
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/services/sharedLibraryService.js';
export * from './src/areas/shared_library/fileRules.js';
export * from './src/areas/shared_library/libraryContext.js';
export { shownType } from './src/areas/shared_library/fileOpen.js';
export { ADD, KIND_WORDS, LIBRARY } from './src/areas/shared_library/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        build.onResolve({ filter: /^\.\/api$/ }, () => ({ path: 'api', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const s = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

const NOW = new Date('2026-11-23T12:00:00');
const MB = 1024 * 1024;
// A row as the server's list sends it (SOT-3; design §8): the audience is `shared_with`.
const row = (extra = {}) => ({
  id: 'f1',
  name: 'Year 5 Maths workbook',
  original_filename: 'Year 5 Maths workbook.pdf',
  content_type: 'application/pdf',
  size_bytes: 19293798,
  page_count: 214,
  owner_user_id: 'u1',
  owner_name: 'Jo Patel',
  owner_left: false,
  mine: false,
  created_at: '2026-11-12T10:00:00',
  shared_with: { kind: 'everyone', people: [] },
  ...extra,
});
const file = (extra = {}) => s.readFile(row(extra));

test('what kind a file is: the word the server gives first, then its type, then its extension', () => {
  assert.equal(s.kindFrom({ kind: 'pdf' }), 'pdf');
  assert.equal(s.kindFrom({ kind: 'DOCX' }), 'word');
  assert.equal(s.kindFrom({ kind: 'image' }), 'picture');
  const pptx = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  assert.equal(s.kindFrom({ contentType: pptx }), 'powerpoint');
  assert.equal(s.kindFrom({ contentType: 'image/png' }), 'picture');
  assert.equal(s.kindFrom({ filename: 'Notes.PDF' }), 'pdf');
  assert.equal(s.kindFrom({ filename: 'slides.pptx' }), 'powerpoint');
  // macro-enabled and old binary Office files aren't taken, so they're never a kind
  assert.equal(s.kindFrom({ filename: 'macro.docm' }), 'other');
  assert.equal(s.kindFrom({ filename: 'old.doc', contentType: 'application/msword' }), 'other');
  assert.equal(s.kindFrom({ filename: 'noextension' }), 'other');
  assert.equal(s.kindFrom(), 'other');
});

test('a file is read from a row of the server list, with who has it', () => {
  const f = file();
  assert.deepEqual(
    { ...f, share: undefined },
    {
      id: 'f1',
      name: 'Year 5 Maths workbook',
      filename: 'Year 5 Maths workbook.pdf',
      contentType: 'application/pdf',
      kind: 'pdf',
      sizeBytes: 19293798,
      pageCount: 214,
      ownerId: 'u1',
      ownerName: 'Jo Patel',
      ownerLeft: false,
      mine: false,
      createdAt: '2026-11-12T10:00:00',
      share: undefined,
    }
  );
  assert.deepEqual(f.share, { kind: 'everyone', people: [] });
  const named = file({ shared_with: { kind: 'people', people: [{ user_id: 'u2', name: 'Ana Diaz' }] } });
  assert.deepEqual(named.share, { kind: 'people', people: [{ id: 'u2', name: 'Ana Diaz' }] });
  // "Only you" is a share with no one in it, whichever way the server says it
  assert.equal(file({ shared_with: { kind: 'people', people: [] } }).share.kind, 'none');
  assert.equal(file({ shared_with: undefined }).share.kind, 'none');
  assert.equal(file({ shared_with: null }).share.kind, 'none'); // how the server sends a private file
  assert.equal(file({ shared_with: undefined, share_scope: 'everyone' }).share.kind, 'everyone');
  // only a PDF has a page count; a size or count the server leaves out stays unknown
  const word = file({
    content_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    page_count: null,
    size_bytes: undefined,
  });
  assert.equal(word.kind, 'word');
  assert.equal(word.pageCount, null);
  assert.equal(word.sizeBytes, null);
});

test('a row as the server sends it has a kind and a content type but no file name', () => {
  const served = s.readFile({
    id: 'f7',
    name: 'Volcano diagram',
    kind: 'picture',
    content_type: 'image/png',
    size_bytes: 2411725,
    page_count: null,
    created_at: '2026-11-03T10:00:00Z',
    owner_user_id: 'u1',
    owner_name: 'Jo Patel',
    owner_left: false,
    mine: true,
    shared_with: null,
  });
  assert.deepEqual(
    [served.kind, served.contentType, served.filename, served.pageCount, served.share.kind],
    ['picture', 'image/png', '', null, 'none']
  );
  assert.equal(s.downloadName(served), 'Volcano diagram.png');
  assert.equal(s.downloadName({ ...served, contentType: 'image/jpeg' }), 'Volcano diagram.jpg');
});

test('a list is a bare array or { items }', () => {
  assert.equal(s.readFiles([row(), row({ id: 'f2' })]).length, 2);
  assert.deepEqual(
    s.readFiles({ items: [row({ id: 'f9' })] }).map((f) => f.id),
    ['f9']
  );
  assert.deepEqual(s.readFiles(undefined), []);
});

test('sizes read as design says: bytes and kilobytes whole, megabytes with one decimal', () => {
  assert.equal(s.sizeText(0), '0 B');
  assert.equal(s.sizeText(900), '900 B');
  assert.equal(s.sizeText(1024), '1 KB');
  assert.equal(s.sizeText(120 * 1024), '120 KB');
  assert.equal(s.sizeText(MB - 1), '1.0 MB');
  assert.equal(s.sizeText(19293798), '18.4 MB');
  assert.equal(s.sizeText(50 * MB), '50.0 MB');
  assert.equal(s.sizeText(null), '');
  assert.equal(s.sizeText(-1), '');
});

test('the line under a name: kind, pages for a PDF and size', () => {
  assert.equal(s.metaLine(file()), 'PDF · 214 pages · 18.4 MB');
  assert.equal(s.metaLine(file({ page_count: 1, size_bytes: 10 * 1024 })), 'PDF · 1 page · 10 KB');
  assert.equal(s.metaLine(file({ page_count: null })), 'PDF · 18.4 MB');
  assert.equal(
    s.metaLine(file({ original_filename: 'a.docx', content_type: '', page_count: null, size_bytes: 120 * 1024 })),
    'Word · 120 KB'
  );
  assert.equal(
    s.metaLine(file({ original_filename: 'a.pptx', content_type: '', page_count: null, size_bytes: 4.1 * MB })),
    'PowerPoint · 4.1 MB'
  );
  assert.equal(
    s.metaLine(file({ original_filename: 'a.png', content_type: 'image/png', page_count: null, size_bytes: 2.3 * MB })),
    'Picture · 2.3 MB'
  );
});

test('who can see it, and who owns it, as a row says them: every row has a value', () => {
  assert.equal(s.whoCanSeeText(file()), 'All teachers');
  assert.equal(
    s.whoCanSeeText(file({ shared_with: { kind: 'people', people: [{ user_id: 'a', name: 'Ana Diaz' }] } })),
    'Ana Diaz'
  );
  const three = file({
    shared_with: { kind: 'people', people: ['a', 'b', 'c'].map((id) => ({ user_id: id, name: `T ${id}` })) },
  });
  assert.equal(s.whoCanSeeText(three), '3 teachers');
  assert.equal(s.sharedWithNames(three), 'T a, T b, T c');
  // a private file says so, however the server sends it (nothing, null, or a share whose teachers have all left)
  assert.equal(s.whoCanSeeText(file({ shared_with: undefined })), 'Only you');
  assert.equal(s.whoCanSeeText(file({ shared_with: null })), 'Only you');
  assert.equal(s.whoCanSeeText(file({ shared_with: { kind: 'people', people: [] } })), 'Only you');
  assert.equal(s.sharedWithNames(file({ shared_with: null })), '');
  assert.equal(s.sharedWithNames(file()), '');
  assert.equal(s.ownerText(file({ mine: true })), 'You');
  assert.equal(s.ownerText(file()), 'Jo Patel');
  assert.equal(s.ownerText(file({ owner_left: true })), 'Jo Patel (left)');
});

test('the second line of a row follows the layout: facts when wide, the date added when narrow, who and when on a phone', () => {
  const mine = file({ mine: true });
  assert.equal(s.secondLine(mine, { layout: 'wide', tab: 'mine', now: NOW }), 'PDF · 214 pages · 18.4 MB');
  assert.equal(s.secondLine(mine, { layout: 'narrow', tab: 'mine', now: NOW }), 'PDF · 214 pages · 18.4 MB · 12 Nov');
  assert.equal(s.secondLine(mine, { layout: 'phone', tab: 'mine', now: NOW }), 'All teachers · 12 Nov');
  assert.equal(
    s.secondLine(file({ mine: true, shared_with: null }), { layout: 'phone', tab: 'mine', now: NOW }),
    'Only you · 12 Nov'
  );
  assert.equal(
    s.secondLine(file({ created_at: '2026-11-23T09:00:00' }), { layout: 'phone', tab: 'shared', now: NOW }),
    'Jo Patel · Today'
  );
  assert.equal(
    s.secondLine(file({ owner_left: true }), { layout: 'phone', tab: 'shared', now: NOW }),
    'Jo Patel (left) · 12 Nov'
  );
});

test('what can be done with a file: PDFs and pictures open and import, Word and PowerPoint only download', () => {
  const kinds = { 'a.pdf': 'pdf', 'a.png': 'picture', 'a.jpg': 'picture', 'a.docx': 'word', 'a.pptx': 'powerpoint' };
  for (const [name, kind] of Object.entries(kinds)) {
    const f = file({ original_filename: name, content_type: '' });
    assert.equal(f.kind, kind, name);
    const shown = kind === 'pdf' || kind === 'picture';
    assert.equal(s.opensInTab(f), shown, name);
    assert.equal(s.canImport(f), shown, name);
  }
  // the menu: the owner and an admin have Share… and Delete, anyone else none (and then no ⋯)
  assert.deepEqual(s.menuItems(file({ mine: true }), false), ['share', 'delete']);
  assert.deepEqual(s.menuItems(file(), true), ['share', 'delete']);
  assert.deepEqual(s.menuItems(file(), false), []);
});

test('a downloaded file is named from its library name, cleaned, with its own extension', () => {
  assert.equal(s.downloadName(file()), 'Year 5 Maths workbook.pdf');
  assert.equal(s.downloadName(file({ name: 'Plan: week 3 / term 2?' })), 'Plan- week 3 - term 2-.pdf');
  assert.equal(s.downloadName(file({ name: 'Already.pdf' })), 'Already.pdf');
  assert.equal(s.downloadName(file({ name: '  ...  ' })), 'file.pdf');
  assert.equal(s.downloadName(file({ name: 'x'.repeat(200) })).length, 120 + '.pdf'.length);
  const png = { original_filename: 'Volcano.png', content_type: 'image/png', name: 'Volcano diagram' };
  assert.equal(s.downloadName(file(png)), 'Volcano diagram.png');
  // with no file name to take it from, the type says which (a picture is a JPG or a PNG)
  assert.equal(
    s.downloadName(file({ ...png, original_filename: '', content_type: 'image/png' })),
    'Volcano diagram.png'
  );
  assert.equal(
    s.downloadName(file({ ...png, original_filename: '', content_type: 'image/jpeg' })),
    'Volcano diagram.jpg'
  );
  assert.equal(
    s.downloadName(file({ original_filename: 'Spelling.docx', content_type: '', name: 'Spelling list' })),
    'Spelling list.docx'
  );
});

test('which list a tab asks for, and which tab the address names', () => {
  assert.equal(s.viewFor('mine'), 'mine');
  assert.equal(s.viewFor('shared'), 'shared');
  // design.md §7: an admin's Shared with me is the same list as everyone's.
  assert.equal(s.viewFor('shared', true), 'shared');
  assert.equal(s.fileTab(new URLSearchParams('tab=shared')), 'shared');
  assert.equal(s.fileTab(new URLSearchParams('tab=anything')), 'mine');
  assert.equal(s.fileTab(new URLSearchParams('')), 'mine');
});

test('lists: newest first, only files owned by others in Shared with me, searched by name or owner', () => {
  const a = file({ id: 'a', name: 'Cells', created_at: '2026-11-01T10:00:00' });
  const b = file({ id: 'b', name: 'Romans', owner_name: 'Ana Diaz', created_at: '2026-11-20T10:00:00' });
  const c = file({ id: 'c', name: 'Volcano', mine: true, created_at: '2026-11-10T10:00:00' });
  assert.deepEqual(
    s.newestFirst([a, b, c]).map((f) => f.id),
    ['b', 'c', 'a']
  );
  assert.deepEqual(
    s.othersOnly([a, b, c]).map((f) => f.id),
    ['a', 'b']
  );
  assert.deepEqual(s.filterFiles([a, b, c], '').length, 3);
  assert.deepEqual(
    s.filterFiles([a, b, c], 'ANA').map((f) => f.id),
    ['b']
  );
  assert.deepEqual(
    s.filterFiles([a, b, c], 'romans diaz').map((f) => f.id),
    ['b']
  );
  assert.deepEqual(s.filterFiles([a, b, c], 'nothing like it'), []);
});

test('the import picker lists the files a teacher owns and the ones shared with them, each once, importable first', () => {
  const own = file({ id: 'own', mine: true, created_at: '2026-11-03T10:00:00' });
  const both = file({ id: 'both', created_at: '2026-11-22T10:00:00' });
  const older = file({ id: 'older', created_at: '2026-11-01T10:00:00' });
  assert.deepEqual(
    s.pickerFiles([own, both], [both, older]).map((f) => f.id),
    ['both', 'own', 'older']
  );
  // Word and PowerPoint follow the PDFs and pictures, however new they are, each group newest first
  const slides = file({
    id: 'slides',
    original_filename: 'a.pptx',
    content_type: '',
    created_at: '2026-11-23T08:00:00',
  });
  const notes = file({ id: 'notes', original_filename: 'a.docx', content_type: '', created_at: '2026-11-02T08:00:00' });
  const picture = file({
    id: 'picture',
    original_filename: 'a.png',
    content_type: 'image/png',
    created_at: '2026-11-10T08:00:00',
  });
  assert.deepEqual(
    s.pickerFiles([notes, older, slides], [picture, both]).map((f) => f.id),
    ['both', 'picture', 'older', 'slides', 'notes']
  );
  assert.deepEqual(s.pickerFiles(undefined, undefined), []);
  assert.equal(s.pickerLine(file({ created_at: '2026-11-19T10:00:00' }), NOW), '214 pages · Jo Patel · 19 Nov');
  assert.equal(s.pickerLine(file({ created_at: '2026-11-22T10:00:00' }), NOW), '214 pages · Jo Patel · Yesterday');
  assert.equal(
    s.pickerLine(file({ mine: true, page_count: null, created_at: '2026-11-20T10:00:00' }), NOW),
    'You · 20 Nov'
  );
});

test('adding a file: only the five types, and 50 MB at most', () => {
  const pick = (name, size = 1000) => ({ name, size });
  for (const name of ['a.pdf', 'A.PDF', 'b.docx', 'c.pptx', 'd.jpg', 'e.jpeg', 'f.PNG'])
    assert.equal(s.checkUpload(pick(name)), null, name);
  for (const name of ['a.doc', 'b.docm', 'c.pptm', 'd.gif', 'e.txt', 'noextension', '.pdf.exe'])
    assert.equal(s.checkUpload(pick(name)), 'type', name);
  assert.equal(s.checkUpload(pick('big.pdf', 50 * MB)), null);
  assert.equal(s.checkUpload(pick('big.pdf', 50 * MB + 1)), 'size');
  assert.equal(s.checkUpload(pick('big.exe', 60 * MB)), 'type'); // the type is the first thing wrong
  assert.equal(s.libraryName('Year 5 Maths workbook.pdf'), 'Year 5 Maths workbook');
  assert.equal(s.libraryName('Plan.v2.final.docx'), 'Plan.v2.final');
  assert.equal(s.libraryName('x'.repeat(200) + '.pdf').length, 120);
  assert.equal(s.libraryName('.pdf'), 'File');
});

test('why a call was refused: by the code the server sends, else by its status', () => {
  const refused = (code, status) => ({ response: { status, data: code ? { detail: 'x', code } : new Blob(['x']) } });
  assert.equal(s.refusalOf(refused('FILE_TYPE', 415)), 'type');
  assert.equal(s.refusalOf(refused('FILE_TOO_BIG', 413)), 'size');
  assert.equal(s.refusalOf(refused('LIBRARY_FULL', 409)), 'full');
  assert.equal(s.refusalOf(refused('DISK_LOW', 503)), 'disk');
  assert.equal(s.refusalOf(refused('FILE_NOT_SHARED', 404)), 'gone');
  assert.equal(s.refusalOf(refused('RECIPIENTS_INVALID', 422)), 'recipients');
  assert.equal(s.refusalOf(refused('ADMIN_ONLY', 403)), 'admin');
  // no code to read: nginx's own 413 and 415, and a file's bytes, whose error body is a blob
  assert.equal(s.refusalOf(refused('', 413)), 'size');
  assert.equal(s.refusalOf(refused('', 415)), 'type');
  assert.equal(s.refusalOf(refused('', 404)), 'gone');
  assert.equal(s.refusalOf(refused('NOT_IN_ORGANIZATION', 409)), 'failed');
  assert.equal(s.refusalOf(refused('SOMETHING_NEW', 500)), 'failed');
  assert.equal(s.refusalOf(new Error('network')), 'failed');
  assert.equal(s.refusalOf(undefined), 'failed');
});

test('what a refused call says: the upload by its reason, the rest by theirs', () => {
  const { ADD, LIBRARY } = s;
  assert.equal(s.uploadWords('type'), ADD.wrongType);
  assert.equal(s.uploadWords('size'), ADD.tooBig);
  assert.equal(s.uploadWords('full'), ADD.full);
  assert.equal(s.uploadWords('disk'), ADD.diskLow);
  assert.equal(s.uploadWords('failed'), ADD.failed);
  assert.equal(s.uploadWords(undefined), ADD.failed);
  assert.equal(ADD.tooBig, 'This file is over 50 MB. Choose a smaller one.');
  assert.equal(ADD.wrongType, 'Use a PDF, Word, PowerPoint, JPG or PNG file.');
  assert.equal(ADD.failed, "Couldn't add the file. Try again.");
  assert.equal(s.refusalWords('gone', LIBRARY.deleteFailed), LIBRARY.gone);
  assert.equal(s.refusalWords('admin', LIBRARY.deleteFailed), 'Only admins can do this.');
  assert.equal(s.refusalWords('recipients', LIBRARY.deleteFailed), LIBRARY.deleteFailed); // the Share dialog says this one
  assert.equal(s.refusalWords('failed', LIBRARY.deleteFailed), LIBRARY.deleteFailed);
});

test("design's own words are in the words file", () => {
  const { LIBRARY, KIND_WORDS } = s;
  assert.deepEqual(
    [LIBRARY.title, LIBRARY.add, LIBRARY.mine, LIBRARY.shared],
    ['Library', 'Add file', 'My files', 'Shared with me']
  );
  assert.equal(LIBRARY.deleteTitle('Cells'), 'Delete “Cells”?');
  assert.equal(
    LIBRARY.deleteLine,
    "It's deleted for everyone it's shared with. Quizzes made from it keep their questions."
  );
  assert.equal(
    LIBRARY.deleteOthersLine('Jo Patel'),
    "Jo Patel's file is deleted for everyone. Quizzes made from it keep their questions."
  );
  assert.equal(LIBRARY.noneMineLine, 'Add books, notes, slides or worksheets to use in quizzes.');
  assert.equal(LIBRARY.gone, 'This file is no longer shared.');
  assert.deepEqual([LIBRARY.whoCanSee, LIBRARY.onlyYou], ['Who can see it', 'Only you']);
  assert.deepEqual(
    [s.ADD.add, s.ADD.addShare],
    ['Add file', 'Add and share'],
    'Only you adds; a shared choice adds and shares'
  );
  assert.equal(s.ADD.full, 'The library is full. Delete files you no longer need, then try again.');
  assert.equal(s.ADD.diskLow, "Files can't be added just now. Try again later.");
  assert.deepEqual(KIND_WORDS, { pdf: 'PDF', word: 'Word', powerpoint: 'PowerPoint', picture: 'Picture' });
});

// ── Sharing ──────────────────────────────────────────────────────────────────────────────────────

test('the share the server is sent: Only you is "people" with no one in it', () => {
  assert.deepEqual(s.shareBody({ scope: 'everyone', userIds: ['a'] }), { scope: 'everyone', user_ids: [] });
  assert.deepEqual(s.shareBody({ scope: 'none', userIds: ['a'] }), { scope: 'people', user_ids: [] });
  assert.deepEqual(s.shareBody({ scope: 'people', userIds: ['a', 'b', 'a'] }), {
    scope: 'people',
    user_ids: ['a', 'b'],
  });
  assert.deepEqual(s.shareBody({ scope: 'people' }), { scope: 'people', user_ids: [] });
});

// ── Where the teacher works ──────────────────────────────────────────────────────────────────────

test('the library exists only in the organisation the tab works in', () => {
  const org = { id: 'o1', name: 'Oak' };
  assert.deepEqual(s.libraryContext(null), { organization: null, inOrganization: false, isAdmin: false });
  assert.deepEqual(s.libraryContext({ organization: org, space: { id: null }, isAdmin: true }), {
    organization: org,
    inOrganization: false, // an organisation, but this tab is in Personal
    isAdmin: false,
  });
  assert.deepEqual(s.libraryContext({ organization: org, space: { id: 'o1' }, isAdmin: false }).inOrganization, true);
  assert.deepEqual(
    s.libraryContext({ organization: { ...org, role: 'admin' }, space: { id: 'o1' }, isAdmin: true }).isAdmin,
    true
  );
  assert.deepEqual(s.libraryContext({ organization: null, space: { id: 'o1' } }).inOrganization, false);
});

// ── What is shown in a tab ───────────────────────────────────────────────────────────────────────

test('a file is shown in a tab only when the reply really is that kind of file', () => {
  assert.equal(s.shownType('pdf', 'application/pdf'), 'application/pdf');
  assert.equal(s.shownType('pdf', 'Application/PDF; charset=binary'), 'application/pdf');
  assert.equal(s.shownType('picture', 'image/png'), 'image/png');
  assert.equal(s.shownType('picture', 'image/jpeg'), 'image/jpeg');
  // a blob URL belongs to this site, so anything that could run is saved instead of shown
  assert.equal(s.shownType('pdf', 'text/html'), null);
  assert.equal(s.shownType('picture', 'image/svg+xml'), null);
  assert.equal(s.shownType('pdf', 'image/png'), null);
  assert.equal(s.shownType('word', 'application/pdf'), null);
  assert.equal(s.shownType('pdf', undefined), null);
});

// ── The calls ────────────────────────────────────────────────────────────────────────────────────

const calls = [];
globalThis.__api = async (method, url, ...rest) => {
  calls.push({ method, url, rest });
  const data = globalThis.__reply;
  return { data, headers: {} };
};
const last = () => calls[calls.length - 1];

test('the list call asks for its view, and reads the reply', async () => {
  globalThis.__reply = { items: [row()] };
  const files = await s.getFiles('shared', { signal: 'sig' });
  assert.equal(last().method, 'get');
  assert.equal(last().url, '/api/shared-library/files');
  assert.deepEqual(last().rest[0], { params: { view: 'shared' }, signal: 'sig' });
  assert.equal(files[0].name, 'Year 5 Maths workbook');
});

test('adding a file sends it as a form with its name and share, and reports the upload', async () => {
  globalThis.__reply = row({ id: 'new' });
  const seen = [];
  const pdf = new File(['%PDF-1.7'], 'Maths.pdf', { type: 'application/pdf' });
  const added = await s.uploadFile(
    { file: pdf, name: 'Maths', share: { scope: 'people', userIds: ['a', 'b'] } },
    { onProgress: (part) => seen.push(part), signal: 'sig' }
  );
  const [body, config] = last().rest;
  assert.equal(last().method, 'post');
  assert.equal(last().url, '/api/shared-library/files');
  assert.ok(body instanceof FormData);
  assert.equal(body.get('file').name, 'Maths.pdf');
  assert.equal(body.get('name'), 'Maths');
  assert.equal(body.get('scope'), 'people');
  assert.deepEqual(body.getAll('user_ids'), ['a', 'b']);
  assert.equal(config.headers['Content-Type'], 'multipart/form-data');
  assert.equal(config.signal, 'sig');
  assert.ok(config.timeout >= 300000, 'room for a 50 MB file on a slow line');
  config.onUploadProgress({ loaded: 25, total: 100 });
  config.onUploadProgress({ loaded: 5, total: undefined }); // no total yet: nothing to report
  assert.deepEqual(seen, [0.25]);
  assert.equal(added.id, 'new');
  // for everyone: no ids at all
  await s.uploadFile({ file: pdf, name: 'Maths', share: { scope: 'everyone', userIds: [] } });
  assert.equal(last().rest[0].get('scope'), 'everyone');
  assert.deepEqual(last().rest[0].getAll('user_ids'), []);
});

test('sharing, deleting and opening each make one call', async () => {
  await s.shareFile('f 1', { scope: 'none', userIds: [] });
  assert.deepEqual(
    [last().method, last().url, last().rest[0]],
    ['patch', '/api/shared-library/files/f%201/share', { scope: 'people', user_ids: [] }]
  );
  await s.deleteFile('f1');
  assert.deepEqual([last().method, last().url], ['delete', '/api/shared-library/files/f1']);
  await s.getFileContent('f1');
  assert.deepEqual([last().method, last().url], ['get', '/api/shared-library/files/f1/content']);
  assert.deepEqual(last().rest[0], { params: undefined, responseType: 'blob', timeout: 120000, signal: undefined });
  await s.getFileContent('f1', { inline: true });
  assert.deepEqual(last().rest[0].params, { inline: 1 });
});

test('questions are made from a file with one call, whose body the caller builds', async () => {
  globalThis.__reply = { questions: [{ question_text: 'What is 2 + 2?' }] };
  const body = { pages: '3-7', document_type: 'lecture_material', question_count: 10 };
  const data = await s.makeQuestions('f1', body, { signal: 'sig' });
  assert.deepEqual([last().method, last().url], ['post', '/api/shared-library/files/f1/quiz-questions']);
  assert.deepEqual(last().rest[0], body);
  assert.deepEqual(last().rest[1], { signal: 'sig', timeout: 285000 });
  assert.equal(data.questions.length, 1);
  assert.deepEqual(s.LIMITS, { fileBytes: 50 * MB, importPages: 20, quizQuestions: 100 });
});
