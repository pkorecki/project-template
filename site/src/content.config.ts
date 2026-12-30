import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.string().min(1);
const field = z.object({ label: text, placeholder: text });

// One JSON file per language. The build fails when a text is missing.
const copy = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/copy' }),
  schema: z.object({
    languageName: text,
    meta: z.object({ title: text, description: text }),
    nav: z.object({
      skip: text,
      main: text,
      language: text,
      features: text,
      about: text,
      contact: text,
      privacy: text,
      home: text,
    }),
    hero: z.object({ title: text, lead: text, primary: text, secondary: text }),
    features: z.object({
      title: text,
      intro: text,
      items: z.array(z.object({ title: text, body: text })).min(1),
    }),
    about: z.object({ title: text, paragraphs: z.array(text).min(1) }),
    contact: z.object({
      title: text,
      intro: text,
      direct: text,
      form: z.object({
        name: field,
        company: field,
        email: field,
        message: field,
        required: text,
        privacyPrefix: text,
        privacyLink: text,
      }),
      // Passed to the browser script as JSON.
      messages: z.object({
        submit: text,
        sending: text,
        success: text,
        turnstileLoading: text,
        turnstileError: text,
        configError: text,
        networkError: text,
        errors: z.object({ validation: text, captcha: text, server: text, default: text }),
      }),
    }),
    footer: z.object({ tagline: text }),
  }),
});

const privacy = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/privacy' }),
  schema: z.object({
    title: text,
    description: text,
    // Shown as a warning. Delete it once the text has had a legal review.
    draftNotice: text.optional(),
  }),
});

export const collections = { copy, privacy };
