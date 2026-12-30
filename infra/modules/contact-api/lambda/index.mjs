import { randomUUID } from 'node:crypto';
import { getMessages, resolveLocale } from './messages.mjs';

const MAX = {
  name: 120,
  company: 200,
  email: 254,
  message: 5000,
  token: 2048,
};

const SECONDS_PER_DAY = 24 * 60 * 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

function parseBody(event) {
  let raw = event?.body ?? '';
  if (event?.isBase64Encoded && typeof raw === 'string') {
    raw = Buffer.from(raw, 'base64').toString('utf8');
  }
  if (!raw) {
    return {};
  }
  const contentType =
    event?.headers?.['content-type'] ??
    event?.headers?.['Content-Type'] ??
    event?.requestContext?.http?.headers?.['content-type'] ??
    '';

  if (String(contentType).includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(raw);
    return {
      name: params.get('name') ?? '',
      company: params.get('company') ?? '',
      email: params.get('email') ?? '',
      message: params.get('message') ?? '',
      locale: params.get('locale') ?? '',
      token: params.get('token') ?? params.get('cf-turnstile-response') ?? '',
    };
  }

  if (typeof raw === 'object') {
    return raw && !Array.isArray(raw) ? raw : {};
  }

  const parsed = JSON.parse(raw);
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
}

function normalize(payload, defaultLocale) {
  const text = (value, { collapse = false } = {}) => {
    if (typeof value !== 'string') {
      return '';
    }
    const trimmed = value.trim();
    return collapse ? trimmed.replace(/\s+/g, ' ') : trimmed;
  };

  return {
    name: text(payload.name, { collapse: true }),
    company: text(payload.company, { collapse: true }),
    email: text(payload.email),
    message: text(payload.message),
    locale: resolveLocale(payload.locale, defaultLocale),
    token: text(payload.token ?? payload['cf-turnstile-response']).slice(0, MAX.token),
  };
}

function isValid(data) {
  return (
    data.name.length > 0 &&
    data.name.length <= MAX.name &&
    data.email.length > 0 &&
    data.email.length <= MAX.email &&
    EMAIL_PATTERN.test(data.email) &&
    data.message.length > 0 &&
    data.message.length <= MAX.message &&
    data.company.length <= MAX.company
  );
}

export function createHandler(deps = {}) {
  const now = deps.now ?? (() => new Date());
  const logger = deps.logger ?? console;
  const config = {
    siteName: process.env.SITE_NAME,
    contactEmail: process.env.CONTACT_EMAIL,
    fromEmail: process.env.FROM_EMAIL,
    retentionDays: Number(process.env.RETENTION_DAYS),
    defaultLocale: process.env.DEFAULT_LOCALE,
    turnstileSecret: process.env.TURNSTILE_SECRET,
    ...deps.config,
  };

  const verifyTurnstile = deps.verifyTurnstile ?? (async () => false);
  const sendEmail = deps.sendEmail ?? (async () => {});
  const storeSubmission = deps.storeSubmission ?? (async () => {});

  return async function handle(event) {
    const method = event?.requestContext?.http?.method ?? event?.httpMethod ?? 'POST';
    if (method !== 'POST') {
      return jsonResponse(405, {
        ok: false,
        code: 'method',
        message: getMessages(config.defaultLocale, config).errors.method,
      });
    }

    let payload;
    try {
      payload = parseBody(event);
    } catch {
      return jsonResponse(400, {
        ok: false,
        code: 'validation',
        message: getMessages(config.defaultLocale, config).errors.validation,
      });
    }

    const data = normalize(payload, config.defaultLocale);
    const messages = getMessages(data.locale, config);

    if (!isValid(data)) {
      return jsonResponse(400, {
        ok: false,
        code: 'validation',
        message: messages.errors.validation,
      });
    }

    if (!data.token) {
      return jsonResponse(400, {
        ok: false,
        code: 'captcha',
        message: messages.errors.captcha,
      });
    }

    const remoteIp =
      event?.requestContext?.http?.sourceIp ?? event?.requestContext?.identity?.sourceIp ?? '';

    let verified = false;
    try {
      verified = await verifyTurnstile({
        token: data.token,
        remoteIp,
        secret: config.turnstileSecret,
      });
    } catch (error) {
      logger.error('Turnstile verification failed', error);
      return jsonResponse(500, {
        ok: false,
        code: 'server',
        message: messages.errors.server,
      });
    }

    if (verified !== true) {
      return jsonResponse(400, {
        ok: false,
        code: 'captcha',
        message: messages.errors.captcha,
      });
    }

    try {
      await sendEmail({
        to: config.contactEmail,
        from: config.fromEmail,
        replyTo: data.email,
        subject: messages.email.subject(data),
        text: messages.email.body(data),
      });

      const createdAt = now();
      const item = {
        id: randomUUID(),
        createdAt: createdAt.toISOString(),
        expiresAt: Math.floor(createdAt.getTime() / 1000) + config.retentionDays * SECONDS_PER_DAY,
        locale: data.locale,
        name: data.name,
        company: data.company,
        email: data.email,
        message: data.message,
      };

      await storeSubmission(item);
    } catch (error) {
      logger.error('Contact submission processing failed', error);
      return jsonResponse(500, {
        ok: false,
        code: 'server',
        message: messages.errors.server,
      });
    }

    return jsonResponse(200, {
      ok: true,
      message: messages.success,
    });
  };
}

let defaultHandlerPromise;

async function getDefaultHandler() {
  if (!defaultHandlerPromise) {
    defaultHandlerPromise = (async () => {
      const [{ SESv2Client, SendEmailCommand }, { DynamoDBClient }, { DynamoDBDocumentClient, PutCommand }] =
        await Promise.all([
          import('@aws-sdk/client-sesv2'),
          import('@aws-sdk/client-dynamodb'),
          import('@aws-sdk/lib-dynamodb'),
        ]);

      // Lambda sets AWS_REGION, and the SDK is part of the Node.js runtime.
      const ses = new SESv2Client();
      const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient());

      return createHandler({
        verifyTurnstile: async ({ token, remoteIp, secret }) => {
          if (!secret) {
            throw new Error('TURNSTILE_SECRET is not configured');
          }
          const form = new URLSearchParams({ secret, response: token });
          if (remoteIp) {
            form.set('remoteip', remoteIp);
          }
          const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: form,
            signal: AbortSignal.timeout(5000),
          });
          if (!response.ok) {
            throw new Error(`Turnstile siteverify returned HTTP ${response.status}`);
          }
          const result = await response.json();
          return result.success === true;
        },
        sendEmail: async ({ to, from, replyTo, subject, text }) => {
          await ses.send(
            new SendEmailCommand({
              FromEmailAddress: from,
              Destination: { ToAddresses: [to] },
              ReplyToAddresses: [replyTo],
              Content: {
                Simple: {
                  Subject: { Data: subject, Charset: 'UTF-8' },
                  Body: { Text: { Data: text, Charset: 'UTF-8' } },
                },
              },
            }),
          );
        },
        storeSubmission: async (item) => {
          await dynamo.send(
            new PutCommand({
              TableName: process.env.TABLE_NAME,
              Item: item,
            }),
          );
        },
      });
    })();
  }
  return defaultHandlerPromise;
}

export async function handler(event, context) {
  const handle = await getDefaultHandler();
  return handle(event, context);
}
