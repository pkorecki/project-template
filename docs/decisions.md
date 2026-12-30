# Decisions

Why the template looks the way it does. Change any of these when your project needs something else.

## Project setup

**One configuration file.** Terraform, the website and the deploy script all read `project.config.json`. In the reference project the same values were repeated in several places. Only values that are private or belong to one Cloudflare account are separate, in `infra/terraform.tfvars`.

**OpenSpec skills are not included.** `openspec init` installs them for the agents you use, in the current version.

## Infrastructure

**Terraform runs only on a developer's machine.** CI would need permission to change IAM, DNS and mail. Here a leaked workflow can at worst change website files.

**The state backend is filled in at `terraform init`.** Backend blocks cannot read variables. The bootstrap stack writes the values to `backend.hcl`.

**A lock file instead of a DynamoDB table.** S3 has supported locking since Terraform 1.10, and the DynamoDB option is deprecated.

**No on/off switches for features.** Conditions on every resource make Terraform harder to read. Each part has its own file, and the runbook explains [how to remove the contact form](../RUNBOOK.md#removing-the-contact-form).

**Terraform checks the AWS account.** `allowed_account_ids` stops a run when the terminal is signed in to a different account.

**DNS without the Cloudflare proxy.** CloudFront already provides TLS and caching. A second CDN in front would add another cache to clear. The cost is that Cloudflare redirect rules do not work, so the `www` redirect is in the CloudFront Function.

## Security

**The deploy role trusts one exact OIDC subject.** No wildcard, only `main`. Terraform rejects anything else. Newer GitHub repositories have numeric IDs in the subject, so copy the value from GitHub instead of typing it.

**The GitHub OIDC provider can be shared.** An AWS account can hold only one. Set `createOidcProvider` to `false` when it already exists.

**The CSP names one contact endpoint.** A pattern for the whole region would also allow other people's Lambda functions. `assetsInlineLimit: 0` in the Astro configuration keeps scripts in files, so the CSP needs no `unsafe-inline` for scripts.

**The contact endpoint is public.** The browser calls it directly. Lambda checks the Turnstile token before it sends or stores anything. There is no rate limit beyond that.

## Website

**One route for all languages.** The default language is at `/`, others under `/<locale>/`. The privacy page is `/privacy/` everywhere, so adding a language needs no new page files.

**System fonts.** There are no font files to license, load or cache. Add your own in `site/src/styles/global.css`.

**No framework in the browser.** The only scripts are the contact form, Turnstile and Web Analytics.

## Known limitations

- There is no custom 404 page. A missing address shows S3's access denied error, as in the reference project.
- `validate` does not check Terraform. Run the commands from [docs/agents/infrastructure.md](agents/infrastructure.md#checks) locally.
- The privacy texts are drafts and need a legal review.
