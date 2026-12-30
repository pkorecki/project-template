# contact-api

AWS-only module for the contact form backend: a DynamoDB table with TTL, a
Lambda function behind a public Function URL, its IAM role and a CloudWatch
log group. The handler checks a Cloudflare Turnstile token before sending mail
through SES or storing a submission.

The Turnstile widget (Cloudflare) and the SES domain identity stay outside the
module; the caller passes the `turnstile_secret` and `ses_identity_arn`.

## Inputs

| Name | Description |
| --- | --- |
| `name` | Base name for AWS resources |
| `domain` | Apex domain (CORS origin, `SITE_NAME`) |
| `www_domain` | `www` subdomain (CORS origin) |
| `contact_email` | Address the form sends to |
| `from_email` | Verified sender address |
| `retention_days` | Submission retention in days |
| `default_locale` | Fallback locale |
| `turnstile_secret` | Turnstile secret key (sensitive) |
| `ses_identity_arn` | SES domain identity ARN |

## Outputs

| Name | Description |
| --- | --- |
| `function_url` | Public endpoint the form posts to |
