// The words for files a drop zone didn't add (Phase 1.59, SOT-4): 1, 3 and 5 files, each react-dropzone code, and
// mixed reasons, where the type words win.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { refusedFiles } from '../src/components/common/refusedFiles.js';

const refused = (names, ...codes) => names.map((name) => ({ file: { name }, errors: codes.map((code) => ({ code })) }));

test('nothing refused, nothing to say', () => {
  assert.equal(refusedFiles([]), '');
  assert.equal(refusedFiles(), '');
});

test('one file of the wrong type points to the listed types', () => {
  assert.equal(
    refusedFiles(refused(['page 1.heic'], 'file-invalid-type')),
    '1 file not added: page 1.heic. Use a file type listed above.'
  );
});

test('three files are all named', () => {
  assert.equal(
    refusedFiles(refused(['a.heic', 'b.docx', 'c.txt'], 'file-invalid-type')),
    '3 files not added: a.heic, b.docx and c.txt. Use a file type listed above.'
  );
});

test('five files name three, then count the rest', () => {
  assert.equal(
    refusedFiles(refused(['a.heic', 'b.heic', 'c.heic', 'd.heic', 'e.heic'], 'file-invalid-type')),
    '5 files not added: a.heic, b.heic, c.heic and 2 more. Use a file type listed above.'
  );
});

test('two files on a one-file zone ask for one at a time', () => {
  assert.equal(
    refusedFiles(refused(['a.pdf', 'b.pdf'], 'too-many-files')),
    '2 files not added: a.pdf and b.pdf. Add one file at a time.'
  );
});

test('any other reason just names the files', () => {
  assert.equal(refusedFiles(refused(['big.pdf'], 'file-too-large')), '1 file not added: big.pdf.');
  assert.equal(refusedFiles(refused(['odd.pdf'])), '1 file not added: odd.pdf.');
});

test('when reasons mix, the type words win', () => {
  const mixed = [
    ...refused(['a.pdf'], 'too-many-files'),
    ...refused(['b.docx'], 'too-many-files', 'file-invalid-type'),
  ];
  assert.equal(refusedFiles(mixed), '2 files not added: a.pdf and b.docx. Use a file type listed above.');
  const largeAndMany = [...refused(['a.pdf'], 'file-too-large'), ...refused(['b.pdf'], 'too-many-files')];
  assert.equal(refusedFiles(largeAndMany), '2 files not added: a.pdf and b.pdf. Add one file at a time.');
});
