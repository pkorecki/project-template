# Agent rules

A static website on AWS with a contact form. DNS, captcha, statistics and incoming mail are in Cloudflare.

## Start here

- `project.config.json`: name, domain, languages, AWS account, repository. Never repeat these values elsewhere.
- `docs/architecture.md`: components, flows and services. Update it when they change.
- `docs/decisions.md`: why things are the way they are. Read it before changing the structure.

Detailed rules are split by topic in `docs/agents/`. Load the one you need:

- [docs/agents/infrastructure.md](docs/agents/infrastructure.md): Terraform rules, provider ownership, infrastructure decisions and local checks.
- [docs/agents/website.md](docs/agents/website.md): Astro site, content, languages, CSP and website checks.
- [docs/agents/workflow.md](docs/agents/workflow.md): OpenSpec changes, Git branches, pull requests and checks overview.

## Non-negotiable

- Only a person runs `terraform apply`, from their own machine. Never add Terraform to GitHub Actions.
- Do not run `apply`, `destroy`, `import` or `state` commands unless the user asks for that exact run.
- Run Terraform tests locally whenever possible. Do not rely on CI alone.
- Never commit or print tokens, `terraform.tfvars`, `backend.hcl` or Terraform state. Values named `PUBLIC_*` end up in the browser, so never put a secret in one.
- Never commit to `main`; work on a branch and propose a pull request. Merge only when the user asks.
- Agree on an OpenSpec change with the user before writing feature code.
