import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const CONTACT_ORIGIN = 'https://abc123.lambda-url.eu-north-1.on.aws';

// Fills the tokens the way the static-site module does.
const code = readFileSync(new URL('./edge.js', import.meta.url), 'utf8')
  .replaceAll('__APEX_DOMAIN__', 'example.com')
  .replaceAll('__CONTACT_ORIGIN__', CONTACT_ORIGIN);

const context = vm.createContext({});
vm.runInContext(`${code}\nthis.handler = handler;`, context);
const { handler } = context;

function request(uri, host = 'example.com', querystring = {}) {
  return { uri, headers: { host: { value: host } }, querystring };
}

test('serves index.html for directory-style URLs', () => {
  for (const [uri, expected] of [
    ['/', '/index.html'],
    ['/en/', '/en/index.html'],
    ['/en', '/en/index.html'],
    ['/en/privacy/', '/en/privacy/index.html'],
    ['/_astro/page.css', '/_astro/page.css'],
  ]) {
    assert.equal(handler({ request: request(uri) }).uri, expected);
  }
});

test('redirects www to the apex domain and keeps path and query', () => {
  const plain = handler({ request: request('/', 'WWW.EXAMPLE.COM:443') });
  assert.equal(plain.statusCode, 301);
  assert.equal(plain.headers.location.value, 'https://example.com/');

  const query = handler({
    request: request('/en/', 'www.example.com', {
      utm: { value: 'x' },
      tag: { multiValue: [{ value: 'a' }, { value: 'b' }] },
    }),
  });
  assert.equal(query.headers.location.value, 'https://example.com/en/?utm=x&tag=a&tag=b');
});

test('adds security headers and allows only this contact endpoint', () => {
  // A viewer-response event carries the request as well.
  const { headers } = handler({
    request: request('/en/'),
    response: { statusCode: 200, headers: {} },
  });
  assert.equal(headers['strict-transport-security'].value, 'max-age=31536000; includeSubDomains');
  assert.equal(headers['x-content-type-options'].value, 'nosniff');
  assert.equal(headers['x-frame-options'].value, 'DENY');
  assert.equal(headers['referrer-policy'].value, 'strict-origin-when-cross-origin');

  const csp = headers['content-security-policy'].value;
  assert.match(csp, /script-src 'self' https:\/\/challenges/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.ok(csp.includes(`cloudflareinsights.com ${CONTACT_ORIGIN};`));
  assert.ok(csp.includes(`form-action 'self' ${CONTACT_ORIGIN};`));
  assert.ok(!csp.includes('*'));
});
