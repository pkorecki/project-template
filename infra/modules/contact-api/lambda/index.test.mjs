import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createHandler } from './index.mjs';
import { LOCALES, getMessages, resolveLocale } from './messages.mjs';

const config = {
  siteName: 'example.com',
  contactEmail: 'contact@example.com',
  fromEmail: 'no-reply@example.com',
  retentionDays: 30,
  defaultLocale: 'pl',
  turnstileSecret: 'test-secret',
};

const MESSAGES = Object.fromEntries(LOCALES.map((locale) => [locale, getMessages(locale, config)]));

function makeEvent(body, overrides = {}) {
  return {
    requestContext: {
      http: { method: 'POST', sourceIp: '203.0.113.7' },
      identity: {},
    },
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    ...overrides,
  };
}

function setup(overrides = {}) {
  const calls = { verify: [], emails: [], stored: [] };
  const deps = {
    config,
    now: () => new Date('2026-12-30T10:00:00.000Z'),
    logger: { error() {} },
    verifyTurnstile: async (args) => {
      calls.verify.push(args);
      return true;
    },
    sendEmail: async (args) => {
      calls.emails.push(args);
    },
    storeSubmission: async (item) => {
      calls.stored.push(item);
    },
    ...overrides,
  };
  return { handle: createHandler(deps), calls };
}

const validPayload = {
  name: 'Anna Kowalska',
  company: 'Przykład Sp. z o.o.',
  email: 'anna@example.com',
  message: 'Proszę o kontakt w sprawie współpracy.',
  locale: 'pl',
  token: 'valid-token',
};

test('accepts a valid submission: verifies Turnstile, sends email, stores record', async () => {
  const { handle, calls } = setup();
  const result = await handle(makeEvent(validPayload));

  assert.equal(result.statusCode, 200);
  const body = JSON.parse(result.body);
  assert.equal(body.ok, true);
  assert.equal(body.message, MESSAGES.pl.success);

  assert.equal(calls.verify.length, 1);
  assert.deepEqual(calls.verify[0], {
    token: 'valid-token',
    remoteIp: '203.0.113.7',
    secret: 'test-secret',
  });

  assert.equal(calls.emails.length, 1);
  assert.equal(calls.emails[0].to, 'contact@example.com');
  assert.equal(calls.emails[0].from, 'no-reply@example.com');
  assert.equal(calls.emails[0].replyTo, 'anna@example.com');
  assert.match(calls.emails[0].subject, /Nowe zapytanie kontaktowe/);
  assert.match(calls.emails[0].text, /Anna Kowalska/);
  assert.match(calls.emails[0].text, /w sprawie współpracy/);

  assert.equal(calls.stored.length, 1);
  const stored = calls.stored[0];
  assert.equal(stored.locale, 'pl');
  assert.equal(stored.name, 'Anna Kowalska');
  assert.equal(stored.company, 'Przykład Sp. z o.o.');
  assert.equal(stored.email, 'anna@example.com');
  assert.equal(stored.message, validPayload.message);
  assert.equal(stored.createdAt, '2026-12-30T10:00:00.000Z');
  assert.equal(stored.expiresAt, Math.floor(Date.parse('2026-12-30T10:00:00.000Z') / 1000) + 30 * 24 * 3600);
  assert.match(stored.id, /^[0-9a-f-]{36}$/);
});

test('rejects an invalid Turnstile token without sending or storing', async () => {
  const { handle, calls } = setup({ verifyTurnstile: async () => false });
  const result = await handle(makeEvent({ ...validPayload, locale: 'de' }));

  assert.equal(result.statusCode, 400);
  const body = JSON.parse(result.body);
  assert.equal(body.ok, false);
  assert.equal(body.code, 'captcha');
  assert.equal(body.message, MESSAGES.de.errors.captcha);
  assert.equal(calls.emails.length, 0);
  assert.equal(calls.stored.length, 0);
});

test('rejects a missing token without calling Turnstile or downstream services', async () => {
  const { handle, calls } = setup();
  const { token: _token, ...withoutToken } = validPayload;
  const result = await handle(makeEvent(withoutToken));

  assert.equal(result.statusCode, 400);
  assert.equal(JSON.parse(result.body).code, 'captcha');
  assert.equal(calls.verify.length, 0);
  assert.equal(calls.emails.length, 0);
  assert.equal(calls.stored.length, 0);
});

test('rejects invalid input with a localized validation error', async () => {
  const { handle, calls } = setup();
  const result = await handle(
    makeEvent({ ...validPayload, email: 'not-an-email', locale: 'en' }),
  );

  assert.equal(result.statusCode, 400);
  const body = JSON.parse(result.body);
  assert.equal(body.code, 'validation');
  assert.equal(body.message, MESSAGES.en.errors.validation);
  assert.equal(calls.verify.length, 0);
  assert.equal(calls.emails.length, 0);
  assert.equal(calls.stored.length, 0);
});

test('uses the email template of the page language', async () => {
  for (const locale of LOCALES) {
    const { handle, calls } = setup();
    const result = await handle(makeEvent({ ...validPayload, locale }));
    assert.equal(result.statusCode, 200);
    const email = calls.emails[0];
    assert.equal(email.subject, MESSAGES[locale].email.subject(validPayload));
    assert.equal(email.text, MESSAGES[locale].email.body({ ...validPayload, locale }));
    assert.equal(JSON.parse(result.body).message, MESSAGES[locale].success);
  }

  assert.equal(resolveLocale('fr', 'en'), 'en');
});

test('returns a localized actionable error when email delivery fails', async () => {
  let logged = 0;
  const { handle, calls } = setup({
    sendEmail: async () => {
      throw new Error('SES failure');
    },
    logger: {
      error() {
        logged += 1;
      },
    },
  });

  const result = await handle(makeEvent({ ...validPayload, locale: 'en' }));

  assert.equal(result.statusCode, 500);
  const body = JSON.parse(result.body);
  assert.equal(body.ok, false);
  assert.equal(body.code, 'server');
  assert.match(body.message, /contact@example\.com/);
  assert.equal(body.message, MESSAGES.en.errors.server);
  assert.equal(calls.stored.length, 0);
  assert.equal(logged, 1);
});

test('returns a localized actionable error when storage fails', async () => {
  const { handle, calls } = setup({
    storeSubmission: async () => {
      throw new Error('DynamoDB failure');
    },
  });

  const result = await handle(makeEvent(validPayload));

  assert.equal(result.statusCode, 500);
  const body = JSON.parse(result.body);
  assert.equal(body.code, 'server');
  assert.equal(body.message, MESSAGES.pl.errors.server);
  assert.match(body.message, /contact@example\.com/);
  assert.equal(calls.emails.length, 1);
});

test('returns a localized error when Turnstile verification throws', async () => {
  const { handle, calls } = setup({
    verifyTurnstile: async () => {
      throw new Error('Siteverify unavailable');
    },
  });

  const result = await handle(makeEvent({ ...validPayload, locale: 'de' }));

  assert.equal(result.statusCode, 500);
  const body = JSON.parse(result.body);
  assert.equal(body.code, 'server');
  assert.equal(body.message, MESSAGES.de.errors.server);
  assert.equal(calls.emails.length, 0);
  assert.equal(calls.stored.length, 0);
});

test('supports base64-encoded and urlencoded form submissions', async () => {
  const { handle, calls } = setup();
  const form = new URLSearchParams({
    name: 'Jan Nowak',
    company: '',
    email: 'jan@example.com',
    message: 'Proszę o kontakt.',
    locale: 'pl',
    'cf-turnstile-response': 'form-token',
  }).toString();

  const result = await handle(
    makeEvent(form, {
      isBase64Encoded: true,
      body: Buffer.from(form, 'utf8').toString('base64'),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    }),
  );

  assert.equal(result.statusCode, 200);
  assert.equal(calls.verify[0].token, 'form-token');
  assert.equal(calls.emails.length, 1);
});

test('rejects oversized fields and non-object JSON bodies', async () => {
  const { handle } = setup();

  const oversized = await handle(makeEvent({ ...validPayload, message: 'a'.repeat(5001) }));
  assert.equal(oversized.statusCode, 400);
  assert.equal(JSON.parse(oversized.body).code, 'validation');

  const nullBody = await handle(makeEvent('null'));
  assert.equal(nullBody.statusCode, 400);
  assert.equal(JSON.parse(nullBody.body).code, 'validation');

  const arrayBody = await handle(makeEvent('[]'));
  assert.equal(arrayBody.statusCode, 400);
  assert.equal(JSON.parse(arrayBody.body).code, 'validation');
});

test('collapses whitespace in name and company', async () => {
  const { handle, calls } = setup();
  const result = await handle(
    makeEvent({ ...validPayload, name: '  Anna\n  Kowalska  ', company: 'Przykład\tSp. z o.o.' }),
  );

  assert.equal(result.statusCode, 200);
  assert.equal(calls.stored[0].name, 'Anna Kowalska');
  assert.equal(calls.stored[0].company, 'Przykład Sp. z o.o.');
});

test('rejects non-POST methods', async () => {
  const { handle, calls } = setup();
  const result = await handle({
    requestContext: { http: { method: 'GET' } },
  });

  assert.equal(result.statusCode, 405);
  assert.equal(calls.emails.length, 0);
  assert.equal(calls.stored.length, 0);
});

test('has messages for every configured language', () => {
  const project = JSON.parse(
    readFileSync(new URL('../../../../project.config.json', import.meta.url), 'utf8'),
  );
  for (const locale of project.locales) {
    assert.ok(LOCALES.includes(locale), `messages.mjs has no "${locale}" texts`);
  }
});
