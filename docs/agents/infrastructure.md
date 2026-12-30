# Infrastructure

Rules for changing the infrastructure. Read [decisions.md](../decisions.md) before changing the structure; this file covers day-to-day work.

## Rules

- **Terraform runs only on a person's machine.** Only a person decides to run `terraform apply`. Never add Terraform to GitHub Actions.
- Do not run `apply`, `destroy`, `import` or `state` commands unless the user asks for that exact run. `plan` is fine to verify a change.
- Use the region from `project.config.json`. For AWS, `eu-north-1` is the preferred region. The only exception is the CloudFront certificate, which must be in `us-east-1`.
- Say what a new service costs before adding it. Prefer free tiers.
- Do not bypass the guards in Terraform: `allowed_account_ids` stops a run in the wrong AWS account, and the config guard rejects example values and unsafe OIDC subjects.
- No on/off switches for features. Remove a feature by deleting its resources; [RUNBOOK.md](../../RUNBOOK.md#removing-the-contact-form) covers the contact form.
- Refactors that keep behavior unchanged must use `moved` blocks so state is renamed instead of destroyed and recreated. A plan after the refactor must show only moves. Remove the blocks after the first successful apply.
- Manual steps stay manual and are listed in [RUNBOOK.md](../../RUNBOOK.md): creating the Cloudflare zone, switching on Email Routing, and requesting SES production access.

## Providers and service ownership

| Area | Service | Provider / owner | Notes |
| --- | --- | --- | --- |
| Website hosting | S3 bucket, CloudFront, Origin Access Control, CloudFront Function | AWS (`aws`) | S3 is private; CloudFront reads it through OAC |
| TLS certificate | ACM | AWS (`aws.us_east_1`) | CloudFront accepts only `us-east-1` certificates |
| Contact backend | Lambda Function URL, DynamoDB, IAM role, CloudWatch Logs | AWS (`aws`) | Function URL is public; the handler checks Turnstile first |
| Contact packaging | Lambda zip archive | `hashicorp/archive` | Local provider used by the contact backend |
| Outgoing mail | SES domain identity and DKIM | AWS (`aws`) | Identity managed in Terraform; production access requested manually |
| Terraform state | S3 bucket with native lock file | AWS bootstrap (`aws`) | `backend.hcl`, Terraform state and `terraform.tfvars` are never committed |
| GitHub access | IAM deploy role and GitHub OIDC provider | AWS (`aws`) | Trust is limited to the exact `main` ref of one repository |
| DNS | Zone and records, including ACM, SES and DKIM validation | Cloudflare (`cloudflare`) | Records are DNS-only, grey cloud; no Cloudflare proxy |
| Captcha | Turnstile widget | Cloudflare (`cloudflare`) | Only its secret is passed to the AWS contact backend |
| Page statistics | Web Analytics | Cloudflare (`cloudflare`) | Cookieless; the site includes the script |
| Incoming mail | Email Routing address and rule | Cloudflare (`cloudflare`) | Switched on manually; rules managed in Terraform |
| Repository and deploy | GitHub repository, Actions, OIDC issuer, repository variables | GitHub | Terraform output feeds the variables; none is a secret |

Provider versions are pinned in `versions.tf` and the committed `.terraform.lock.hcl` files.

## Boundaries and key decisions

- **AWS-only modules, cross-provider glue in the root.** Reusable capabilities are Terraform modules that talk only to AWS. Anything spanning providers stays in the root composition: ACM validation with Cloudflare DNS, the SES identity, the Turnstile widget and its secret, and the GitHub OIDC provider.
- **One root and one state.** The project has one environment and tightly coupled cross-provider resources, so there is no per-module or per-environment state split.
- **The certificate stays in the root.** Because CloudFront requires `us-east-1` and validation records live in Cloudflare, the validated certificate ARN is passed into the website capability.
- **Turnstile and SES live in the root.** Only the Turnstile secret and the SES identity ARN are passed to the contact backend, keeping it AWS-only.
- **S3 native state locking.** No DynamoDB lock table. State lives in a versioned S3 bucket created once by the bootstrap stack.
- **Cloudflare is DNS-only.** CloudFront already provides TLS and caching, and a second cache would need clearing. Cloudflare redirect rules are unavailable, so the `www` redirect is handled in the CloudFront Function.
- **No Terraform in CI.** The CI workflow runs read-only static checks only. It never has AWS or Cloudflare credentials.
- **Checkov findings are advisory.** The CI runs Checkov with soft failure, so it reports issues without blocking a pull request.
- **The contact endpoint is public on purpose.** There is no rate limit beyond the Turnstile check.
- **State contains a secret.** The Turnstile secret is stored in state and in the Lambda environment. Treat access to the state bucket as carefully as access to the AWS account.

## Checks

Run Terraform checks locally whenever possible, from `infra/`:

```sh
terraform fmt -check -recursive
terraform validate
terraform test
```

**Terraform tests must be executed locally whenever possible.** Do not rely on CI alone to run `terraform test`; run it before proposing or finishing a Terraform change. Also run the Lambda and edge function tests locally (see [website.md](website.md#checks)) whenever their code changes.

When available, also run the static analysers that CI runs.

From `infra/`:

```sh
tflint --init
tflint --recursive
```

From the repository root:

```sh
checkov --directory infra
```

## Secrets

- Never commit or print tokens, `terraform.tfvars`, `backend.hcl` or Terraform state.
- The Cloudflare API token comes from `CLOUDFLARE_API_TOKEN` in the terminal running Terraform. Do not store it in the repository.
- Values named `PUBLIC_*` end up in the browser. Never put a secret in one.
- Commit the `.terraform.lock.hcl` files so everyone uses the same provider versions.
