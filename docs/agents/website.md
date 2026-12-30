# Website

The website lives in `site/` and is built with Astro. It is a static site; the only runtime code is the contact form, Turnstile and Cloudflare Web Analytics.

## Rules

- `project.config.json` is the single source for name, domain, languages, AWS account and repository. Never repeat those values in site code, tests or workflows.
- Texts are in `site/src/content/`, one file per language. Privacy texts are in `site/src/content/privacy/`. Keep the `[retention period]` placeholder equal to `email.retentionDays`.
- There is no framework in the browser. Keep the browser scripts small and bundle fonts as system fonts unless a project needs otherwise.
- Inline scripts would need `'unsafe-inline'` in the CSP, so the Astro config keeps scripts in files (`assetsInlineLimit: 0`).
- Values named `PUBLIC_*` end up in the browser. Never put a secret in one.
- Deployment runs in GitHub Actions on merges to `main` that change `site/` or `project.config.json`. Settings come from GitHub repository variables produced by Terraform outputs, not from secrets.
- To roll back, revert the pull request and merge the revert. Git is the history; the site bucket keeps no old versions.

## Checks

Run from `site/` (Node.js 24):

```sh
npm run check
npm test
npm run build
```

`npm test` runs the Lambda handler tests and the CloudFront Function tests locally. Run them whenever that code changes.

## Easy to miss

- A script or API on a new origin must be added to the CSP in the CloudFront Function code (`infra/modules/static-site/edge.js`).
- A new language needs a file in `site/src/content/copy/`, one in `site/src/content/privacy/`, an entry in the Lambda messages file (`infra/modules/contact-api/lambda/messages.mjs`) and a place in `locales` in `project.config.json`.
