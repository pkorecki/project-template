# static-site

AWS-only module for a static website behind CloudFront: a private S3 bucket
with bucket-owner-enforced ownership, public-access block and SSE, an origin
access control, a CloudFront Function for the `www` redirect and security
headers, and the CloudFront distribution.

The TLS certificate is **not** managed here. CloudFront accepts only
`us-east-1` certificates, and their DNS validation records are created in
Cloudflare, so the caller passes a validated `acm_certificate_arn`.

## Inputs

| Name | Description |
| --- | --- |
| `name` | Base name for AWS resources |
| `display_name` | Human-readable name for comments |
| `domain` | Apex domain |
| `www_domain` | `www` subdomain |
| `account_id` | AWS account ID (keeps the bucket name unique) |
| `acm_certificate_arn` | Validated ACM certificate ARN |
| `contact_origin` | Contact form origin, added to the CSP |
| `tags` | Common tags |

## Outputs

| Name | Description |
| --- | --- |
| `bucket` | Site bucket name |
| `bucket_arn` | Site bucket ARN |
| `distribution_id` | CloudFront distribution ID |
| `distribution_domain_name` | CloudFront domain for DNS records |
| `distribution_arn` | CloudFront distribution ARN |
