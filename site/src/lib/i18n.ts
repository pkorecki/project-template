import { getEntry, type CollectionEntry } from 'astro:content';
import { project } from './project';

export type Copy = CollectionEntry<'copy'>['data'];
export type Page = 'home' | 'privacy';

const slugs: Record<Page, string> = { home: '', privacy: 'privacy/' };

// The default language lives at the root: /privacy/, but /en/privacy/.
export function pagePath(page: Page, locale: string): string {
  const prefix = locale === project.defaultLocale ? '/' : `/${locale}/`;
  return prefix + slugs[page];
}

// Used by the [locale] pages. The default language is also served under its
// prefix, with a canonical link to the root.
export function localePaths() {
  return project.locales.map((locale) => ({ params: { locale } }));
}

// Texts may contain {name} and {email}, filled from project.config.json.
function fillTokens<T>(value: T): T {
  if (typeof value === 'string') {
    return value
      .replaceAll('{name}', project.name)
      .replaceAll('{email}', project.contactEmail) as T;
  }
  if (Array.isArray(value)) {
    return value.map(fillTokens) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, fillTokens(entry)]),
    ) as T;
  }
  return value;
}

export async function getCopy(locale: string): Promise<Copy> {
  const entry = await getEntry('copy', locale);
  if (!entry) {
    throw new Error(`Add src/content/copy/${locale}.json or remove "${locale}" from project.config.json`);
  }
  return fillTokens(entry.data);
}

export async function getPrivacy(locale: string) {
  const entry = await getEntry('privacy', locale);
  if (!entry) {
    throw new Error(`Add src/content/privacy/${locale}.md or remove "${locale}" from project.config.json`);
  }
  return entry;
}
