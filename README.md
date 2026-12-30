# Project template

A starting point for small websites built with coding agents:

- **Website:** Astro, several languages, contact form
- **Hosting:** AWS (S3, CloudFront, Lambda, DynamoDB, SES)
- **DNS, captcha, statistics, incoming mail:** Cloudflare
- **Infrastructure:** Terraform, run by hand
- **Repository and deployment:** GitHub and GitHub Actions
- **Way of working:** OpenSpec changes, branches and pull requests

It is based on a working project. [docs/architecture.md](docs/architecture.md) shows the components, the flows and every service used.

## Start a new project

1. Copy this directory, including hidden files, to a new repository.
2. Fill in `project.config.json`.
3. Install the OpenSpec skills for your agent, for example Claude Code:

   ```sh
   npx @fission-ai/openspec@2 init --tools claude
   ```

4. Follow [RUNBOOK.md](RUNBOOK.md) to create the infrastructure and publish the site.
5. Replace the example texts in `site/src/content/`, the colors in `site/src/styles/global.css` and `site/public/favicon.svg`.
6. Rewrite this README for your project.

## Work on the website

You need Node.js 24.

```sh
cd site
npm ci
npm run dev
```

The page works without AWS. Sending the form needs the deployed Lambda function.

## Configuration

`project.config.json`:

| Field | Meaning |
| --- | --- |
| `name` | Prefix of AWS resource names: 3–30 lowercase letters, digits or hyphens |
| `displayName` | Name shown on the website |
| `domain` | Main domain, without `www` |
| `locales`, `defaultLocale` | Languages; the default one is served at `/` |
| `aws.accountId`, `aws.region` | Where Terraform creates resources |
| `github.repository` | `owner/repository` |
| `github.oidcSubject` | Identity allowed to deploy; [RUNBOOK.md, step 1](RUNBOOK.md#1-repository-and-configuration) shows how to read it |
| `github.createOidcProvider` | `false` if the AWS account already has a GitHub OIDC provider |
| `email.contact`, `email.sender` | Part before `@` of the public and the sending address |
| `email.retentionDays` | How long form submissions are kept |

The privacy texts have a `[retention period]` placeholder. Fill it in and keep it equal to `email.retentionDays`.

## Contents

| Path | Contents |
| --- | --- |
| `site/` | Website and `scripts/deploy.sh` |
| `infra/` | Terraform, Lambda function, CloudFront Function and tests |
| `infra/bootstrap/` | One-time setup of the Terraform state bucket |
| `.github/workflows/` | Pull request checks and deployment |
| `openspec/` | Specifications and planned changes |
| `AGENTS.md` | Entry point for coding agents; `CLAUDE.md` points to it |
| `docs/` | Architecture and decisions |
| `docs/agents/` | Detailed agent rules by topic: infrastructure, website and workflow |
