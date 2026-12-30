output "site_url" {
  description = "Public website address."
  value       = "https://${local.domain}"
}

output "site_bucket" {
  description = "Bucket that holds the built website."
  value       = module.static_site.bucket
}

output "cloudfront_distribution_id" {
  description = "Distribution to invalidate after a deployment."
  value       = module.static_site.distribution_id
}

output "contact_function_url" {
  description = "Endpoint the contact form posts to."
  value       = module.contact_api.function_url
}

output "turnstile_site_key" {
  description = "Public Turnstile key for the contact form."
  value       = cloudflare_turnstile_widget.contact.sitekey
}

output "cf_beacon_token" {
  description = "Public Web Analytics token."
  value       = cloudflare_web_analytics_site.site.site_token
}

output "github_variables" {
  description = "GitHub repository variables for the deployment workflow, in dotenv format. None of them is secret."
  value       = <<-EOT
    AWS_DEPLOY_ROLE_ARN=${aws_iam_role.deploy.arn}
    AWS_REGION=${local.region}
    SITE_BUCKET=${module.static_site.bucket}
    CLOUDFRONT_DISTRIBUTION_ID=${module.static_site.distribution_id}
    PUBLIC_CONTACT_ENDPOINT=${module.contact_api.function_url}
    PUBLIC_TURNSTILE_SITE_KEY=${cloudflare_turnstile_widget.contact.sitekey}
    PUBLIC_CF_BEACON_TOKEN=${cloudflare_web_analytics_site.site.site_token}
  EOT
}
