// The auth service's new calls (Phase 1.65, S4.1; SOT-4.5, SOT-10, D21, T-13): `options` is false on any failure or a
// 404, the refusals keep the server's code and extra fields (never axios's own code), and register sends `emailCode`.
// Area: identity
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// authService.js as written, with a stand-in API client: each test sets globalThis.authApi's get and post.
const standIns = {
  api: `export default {
    get: (...args) => globalThis.authApi.get(...args),
    post: (...args) => globalThis.authApi.post(...args),
  };`,
};
const bundle = await build({
  stdin: { contents: "export { default } from './src/services/authService.js';", resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /(^|\/)api$/ }, (args) => ({ path: args.path.split('/').pop(), namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const { default: authService } = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

// An axios-like failure: a status and body from the server, with axios's own code beside them.
const refused = (status, data, axiosCode = status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST') =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    code: axiosCode,
    isAxiosError: true,
    response: { status, data },
  });
const networkDown = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', isAxiosError: true });

// Each call's path and body, and the answer (a value) or the failure (an Error) the stand-in gives.
function answer(result) {
  const calls = [];
  const reply = async (method, url, body) => {
    calls.push([method, url, body]);
    if (result instanceof Error) throw result;
    return { data: result };
  };
  globalThis.authApi = {
    get: (url) => reply('get', url),
    post: (url, body) => reply('post', url, body),
  };
  return calls;
}

// register logs its failures for the developer, as before; the tests keep the output clean.
mock.method(console, 'error', () => {});

test('options: true only for {"account_emails": true}', async () => {
  const calls = answer({ account_emails: true });
  assert.deepEqual(await authService.options(), { accountEmails: true, supportContact: '' });
  assert.deepEqual(calls, [['get', '/api/auth/options', undefined]]);
  answer({ account_emails: false, support_contact: 'help@example.com' });
  assert.deepEqual(await authService.options(), { accountEmails: false, supportContact: 'help@example.com' });
});

const NO_EMAILS = { accountEmails: false, supportContact: '' };

test('options: any other answer or any failure is false, a 404 from an older server included', async () => {
  for (const body of [{}, null, '<html>', { accountEmails: true }, { account_emails: 'true' }, { account_emails: 1 }]) {
    answer(body);
    assert.deepEqual(await authService.options(), NO_EMAILS, JSON.stringify(body));
  }
  for (const failure of [
    refused(404, { detail: 'Not Found' }),
    refused(500, 'oops'),
    refused(429, {}),
    networkDown(),
  ]) {
    answer(failure);
    assert.deepEqual(await authService.options(), NO_EMAILS, failure.message);
  }
});

test('sendSignupCode sends the address and reads the 202 in camelCase', async () => {
  const calls = answer({ expires_in_minutes: 10, resend_after_seconds: 42 });
  assert.deepEqual(await authService.sendSignupCode('jo@example.org'), {
    expiresInMinutes: 10,
    resendAfterSeconds: 42,
  });
  assert.deepEqual(calls, [['post', '/api/auth/signup-code', { email: 'jo@example.org' }]]);
  answer({});
  assert.deepEqual(await authService.sendSignupCode('jo@example.org'), {
    expiresInMinutes: 10,
    resendAfterSeconds: 60,
  });
});

test("a refused code keeps the server's code and retry_after_seconds as retryAfterSeconds", async () => {
  answer(refused(429, { detail: 'Too many codes.', code: 'TOO_MANY_CODES', retry_after_seconds: 1800 }));
  await assert.rejects(authService.sendSignupCode('jo@example.org'), (error) => {
    assert.equal(error.message, 'Too many codes.');
    assert.equal(error.status, 429);
    assert.equal(error.code, 'TOO_MANY_CODES');
    assert.equal(error.retryAfterSeconds, 1800);
    assert.equal(error.triesLeft, null);
    return true;
  });
});

test("slowapi's 429 has no code of ours, and axios's own code never takes its place", async () => {
  answer(refused(429, { error: 'Rate limit exceeded: 60 per 1 minute' }));
  await assert.rejects(authService.sendSignupCode('jo@example.org'), (error) => {
    assert.equal(error.status, 429);
    assert.equal(error.code, '', 'not ERR_BAD_REQUEST');
    assert.equal(error.retryAfterSeconds, null);
    assert.equal(error.message, "Couldn't send the code. Try again.");
    return true;
  });
  answer(networkDown());
  await assert.rejects(authService.sendSignupCode('jo@example.org'), (error) => {
    assert.equal(error.status, undefined);
    assert.equal(error.code, '', 'not ERR_NETWORK');
    return true;
  });
});

test('register sends emailCode with the code, and the body is exactly as before without one', async () => {
  const details = { fullName: 'Jo Patel', email: 'jo@example.org', password: 'long enough', accountType: 'parent' };
  const calls = answer({ id: 'u1' });
  assert.deepEqual(await authService.register({ ...details, acceptedTermsVersion: 't1', emailCode: '012345' }), {
    id: 'u1',
  });
  await authService.register(details);
  await authService.register({ ...details, emailCode: '' });
  assert.deepEqual(
    calls.map(([, url, body]) => [url, body]),
    [
      ['/api/auth/register', { ...details, acceptedTermsVersion: 't1', emailCode: '012345' }],
      ['/api/auth/register', details],
      ['/api/auth/register', details],
    ]
  );
});

test("register's refusals keep status, code and tries_left as triesLeft; the words are the server's", async () => {
  answer(refused(400, { detail: "That code isn't right.", code: 'CODE_WRONG', tries_left: 3 }));
  await assert.rejects(authService.register({ email: 'jo@example.org', emailCode: '111111' }), (error) => {
    assert.deepEqual([error.status, error.code, error.triesLeft], [400, 'CODE_WRONG', 3]);
    assert.equal(error.message, "That code isn't right.");
    return true;
  });
  answer(refused(400, { detail: 'An account with this email already exists.', code: 'ACCOUNT_EXISTS' }));
  await assert.rejects(authService.register({ email: 'jo@example.org' }), { status: 400, code: 'ACCOUNT_EXISTS' });
  answer(refused(410, { detail: 'This code has expired.', code: 'CODE_EXPIRED' }));
  await assert.rejects(authService.register({ email: 'jo@example.org' }), { status: 410, code: 'CODE_EXPIRED' });
  // An answer from before the codes: a plain 400 with words only.
  answer(refused(400, { detail: 'An account with this email already exists.' }));
  await assert.rejects(authService.register({ email: 'jo@example.org' }), { status: 400, code: '' });
  // A validation list isn't a sentence: today's fallback words.
  answer(refused(422, { detail: [{ msg: 'field required' }] }));
  await assert.rejects(authService.register({}), { message: 'Registration failed. Please try again.', code: '' });
});

test('a cancelled register is thrown as it is, as before', async () => {
  const cancelled = Object.assign(new Error('canceled'), { code: 'ERR_CANCELED' });
  answer(cancelled);
  await assert.rejects(authService.register({}), (error) => error === cancelled);
});

test('forgotPassword sends the address and the side; a refusal keeps its status for the dialog', async () => {
  const calls = answer('');
  assert.equal(await authService.forgotPassword('jo@example.org'), undefined);
  await authService.forgotPassword('jo@example.org', 'parent');
  assert.deepEqual(calls, [
    ['post', '/api/auth/forgot-password', { email: 'jo@example.org' }],
    ['post', '/api/auth/forgot-password', { email: 'jo@example.org', side: 'parent' }],
  ]);
  answer(refused(429, { error: 'Rate limit exceeded' }));
  await assert.rejects(authService.forgotPassword('jo@example.org'), { status: 429, code: '' });
  answer(refused(404, { detail: 'Not Found' }));
  await assert.rejects(authService.forgotPassword('jo@example.org'), { status: 404 });
});
