# Runbook

How to create the infrastructure and publish the site for the first time. Follow the steps in order. Run commands from the repository root unless a step says otherwise.

## Before you start

You need:

- AWS CLI 2.32 or newer, Terraform 1.11 or newer, Node.js 24, and `gh`
- an AWS account and permission to manage the [services used](docs/architecture.md#aws)
- a Cloudflare account; the free plan is enough
- a domain whose nameservers you can change
- a private inbox for contact mail

Sign in to AWS and GitHub. `aws login` gives short-lived access, so no keys are created. Use a separate profile per project:

```sh
aws login --profile my-project --region eu-north-1
export AWS_PROFILE=my-project
aws sts get-caller-identity
gh auth login
```

## 1. Repository and configuration

1. Create the GitHub repository and push the template to it. The first push to `main` starts a deployment that fails with a list of missing variables. That is expected until step 7.
2. Fill in `project.config.json`. The [README](README.md#configuration) explains the fields. `aws.accountId` is `Account` from the command above.
3. Read the repository's OIDC identity:

   ```sh
   gh api repos/OWNER/REPOSITORY/actions/oidc/customization/sub
   ```

   Set `github.oidcSubject` to the value of `sub_claim_prefix` followed by `:ref:refs/heads/main`. New repositories have numeric IDs in it, for example `repo:owner@123/repository@456:ref:refs/heads/main`. If the response has no `sub_claim_prefix`, use `repo:OWNER/REPOSITORY:ref:refs/heads/main`.

4. Check whether the AWS account already has a GitHub OIDC provider:

   ```sh
   aws iam list-open-id-connect-providers
   ```

   If the list contains `token.actions.githubusercontent.com`, set `github.createOidcProvider` to `false`.

## 2. Cloudflare zone

1. Add the domain to Cloudflare and set the nameservers it gives you at your registrar.
2. Wait until the zone is **Active**.
3. Delete imported records for the domain itself and for `www`. Terraform creates its own.
4. Switch on **Email Routing** for the zone and accept the MX and SPF records. Terraform cannot do this. Do not add addresses or rules by hand.

## 3. Cloudflare token

Create a custom API token limited to this account and this zone:

| Scope | Permission | Level |
| --- | --- | --- |
| Zone | DNS | Edit |
| Zone | Email Routing Rules | Edit |
| Zone | Zone Settings | Edit |
| Account | Turnstile Sites | Edit |
| Account | Account Settings | Read and Edit |
| Account | Email Routing Addresses | Edit |

Account Settings needs both levels: with Edit alone, Terraform cannot read the resources back.

Set it in the terminal without saving it in the shell history:

```sh
read -rs CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN
```

## 4. Terraform state

This creates the state bucket. Run it once per project.

```sh
cd infra/bootstrap
terraform init
terraform apply
terraform output -raw backend_config > ../backend.hcl
```

Back up `infra/bootstrap/terraform.tfstate`. Git ignores it, and it is the only record of this step. `backend.hcl` can be written again at any time with the last command.

## 5. Infrastructure

```sh
cd infra
cp terraform.tfvars.example terraform.tfvars
```

Fill in `terraform.tfvars`. The account ID and zone ID are on the zone's overview page in Cloudflare. Then:

```sh
terraform init -backend-config=backend.hcl
terraform test
terraform plan -out=site.tfplan
terraform apply site.tfplan
```

Allow up to 15 minutes, because the certificate, the distribution and the mail domain are verified along the way.

The first run may stop at the email forwarding rule. Cloudflare sends a verification message to the private inbox: confirm it, then run `terraform plan` and `terraform apply` again. At the end `terraform plan` should report no changes.

Commit `infra/.terraform.lock.hcl` and `infra/bootstrap/.terraform.lock.hcl`, so everyone uses the same provider versions.

## 6. Outgoing mail

New AWS accounts can send mail only to verified addresses. First check that the domain is verified:

```sh
aws sesv2 get-email-identity --email-identity example.com --region eu-north-1 \
  --query '{verified: VerifiedForSendingStatus, dkim: DkimAttributes.Status}'
```

When it shows `true` and `SUCCESS`, open **SES → Account dashboard** in the project's region and request production access. Choose *Transactional* and describe the contact form. Until AWS approves it, the form returns an error. Do not create the domain identity in the SES wizard: Terraform already has it.

## 7. GitHub variables

Terraform prints all seven variables in the format `gh` reads. None is secret.

```sh
cd infra
terraform output -raw github_variables > build/github.env
gh variable set --env-file build/github.env
gh variable list
```

Repeat this when an output changes, for example after recreating the Lambda function.

Then protect `main` in **Settings → Rules**: require a pull request and the `validate` check, and block force pushes. GitHub Free does not offer this for private repositories. There, treat a green `validate` as a rule people follow.

## 8. First deployment

```sh
gh workflow run deploy-site.yml --ref main
gh run list --workflow deploy-site.yml --limit 1
```

Later, every merge to `main` that changes `site/` or `project.config.json` deploys on its own. After changing GitHub variables, start the workflow by hand as above.

You can also deploy from your machine. The script takes the settings from Terraform:

```sh
cd site
npm ci
npm run deploy
```

## 9. Check the live site

```sh
curl -sI https://example.com/
curl -sI https://www.example.com/
```

- [ ] The main domain returns `200` with a `content-security-policy` header.
- [ ] `www` returns `301` to the main domain.
- [ ] Every language and its privacy page opens.
- [ ] The browser console shows no CSP errors.
- [ ] A message sent through the form arrives in the private inbox, and Reply-To is the visitor's address.
- [ ] Mail sent directly to the contact address arrives too. Check the spam folder.
- [ ] Web Analytics in Cloudflare shows the visit after a few minutes.
- [ ] The privacy texts have had a legal review, and `draftNotice` is deleted from them.

## Rolling back

Revert the pull request on GitHub and merge the revert. The deployment then publishes the previous version. The site bucket keeps no old versions; Git is the history.

## Removing the contact form

1. Delete `infra/modules/contact-api/` and `infra/turnstile.tf`, plus `site/src/components/Contact.astro` and `site/src/scripts/contact-form.ts`.
2. Remove the SES resources from `infra/email.tf`. Keep the Email Routing ones if you still want a contact address.
3. Remove the `module "contact_api"` block and `contact_origin` from `infra/main.tf`, and remove the `contact_origin` variable, its `replace()`, and `CONTACT_ORIGIN` with the Turnstile addresses from `infra/modules/static-site/edge.js` and its test.
4. Remove `contact_function_url` and `turnstile_site_key` from `infra/outputs.tf`, and their lines from `github_variables`.
5. Remove `PUBLIC_CONTACT_ENDPOINT` and `PUBLIC_TURNSTILE_SITE_KEY` from the workflow, `site/scripts/deploy.sh`, `site/src/env.d.ts` and `site/src/lib/project.ts`.
6. Remove the Lambda test from the `test` script in `site/package.json`, and `Contact` from `site/src/components/HomePage.astro`.
7. Point the contact links in `Header.astro` and `Hero.astro` somewhere else, and remove the form texts from `site/src/content.config.ts`, `site/src/content/copy/` and `site/src/content/privacy/`.

Then run the checks from [docs/agents/workflow.md](docs/agents/workflow.md#checks).

## Problems

| Symptom | Cause and fix |
| --- | --- |
| Terraform: account ID not allowed | The terminal uses another AWS account. Check `AWS_PROFILE` and `aws.accountId` |
| Terraform: `project.config.json still has example values` | Finish step 1 |
| Terraform: OIDC provider already exists | Set `github.createOidcProvider` to `false` |
| Cloudflare: 401 or 403 | Compare the token with step 3 |
| Cloudflare: record already exists | Delete the imported record and apply again |
| Forwarding rule fails | Confirm the verification message in the private inbox and apply again |
| Deployment: missing variables | Repeat step 7 |
| Deployment: `Not authorized to perform sts:AssumeRoleWithWebIdentity` | `github.oidcSubject` differs from GitHub's value. Repeat step 1.3 and apply |
| Merge did not deploy | It changed neither `site/` nor `project.config.json`. Start the workflow by hand |
| Form returns a server error | See the Lambda logs: `aws logs tail /aws/lambda/NAME-contact --since 15m`. Often SES production access is missing |
| Form is blocked in the browser console | The Function URL changed. Apply Terraform, repeat step 7 and deploy |
| Page shows old content | Wait a few minutes for the CloudFront cache to clear |
