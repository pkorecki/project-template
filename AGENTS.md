# Agent rules

## Project

A static website on AWS with a contact form. DNS, captcha, statistics and incoming mail are in Cloudflare.

- `project.config.json`: name, domain, languages, AWS account, repository. Never repeat these values elsewhere.
- `site/`: Astro website. Texts are in `site/src/content/`, one file per language.
- `infra/`: Terraform, the Lambda function and the CloudFront Function.
- `docs/architecture.md`: components, flows and services. Update it when they change.
- `docs/decisions.md`: why things are the way they are. Read it before changing the structure.

## Spec-driven changes

- Every new feature, and every change to specified behavior, starts as an OpenSpec change in `openspec/changes/<name>/`. This includes bug fixes that change specified behavior.
- Agree on the change with the user before writing feature code.
- Run `openspec validate <name>` before implementing and before archiving.
- Refactoring without a behavior change needs no OpenSpec change.

## Git

- Never commit to `main`. Start each piece of work on a new branch from an updated `main`: `feat/`, `fix/`, `docs/` or `chore/` and a short description.
- Propose the work as a pull request, with its OpenSpec change included. Merge only when the user asks.
- Never force-push `main` or bypass its protection.

## Infrastructure

- Only a person decides to run `terraform apply`, from their own machine. Never add Terraform to GitHub Actions.
- Do not run `apply`, `destroy`, `import` or `state` commands unless the user asks for that exact run.
- Use the region from `project.config.json`. The only exception is the CloudFront certificate, in `us-east-1`.
- Say what a new service costs before adding it, and prefer free tiers.

## Secrets

- Never commit or print tokens, `terraform.tfvars`, `backend.hcl` or Terraform state.
- Values named `PUBLIC_*` end up in the browser. Never put a secret in one.

## Checks

Website, from `site/`:

```sh
npm run check
npm test
npm run build
```

Terraform, from `infra/`:

```sh
terraform fmt -check -recursive
terraform validate
terraform test
```

Easy to miss:

- A script or API on a new origin must be added to the CSP in `infra/modules/static-site/edge.js`.
- A new language needs a file in `site/src/content/copy/`, one in `site/src/content/privacy/`, an entry in `infra/modules/contact-api/lambda/messages.mjs` and a place in `locales`.
