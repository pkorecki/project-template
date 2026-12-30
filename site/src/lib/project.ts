import config from '../../../project.config.json';

export const project = {
  name: config.displayName,
  contactEmail: `${config.email.contact}@${config.domain}`,
  locales: config.locales,
  defaultLocale: config.defaultLocale,
};

// Set by scripts/deploy.sh. The fallback is Cloudflare's public test key, which
// always passes and only works with a test secret.
export const turnstileSiteKey =
  import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';
export const contactEndpoint = import.meta.env.PUBLIC_CONTACT_ENDPOINT || '';
export const cfBeaconToken = import.meta.env.PUBLIC_CF_BEACON_TOKEN || '';
