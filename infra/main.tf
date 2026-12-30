# Composition root. The modules own the AWS-only capabilities; everything that
# spans providers (ACM validation, DNS, SES, Turnstile, OIDC) stays here.

locals {
  # Origin only, without the trailing slash, for the content security policy.
  contact_origin = trimsuffix(module.contact_api.function_url, "/")
}

module "static_site" {
  source = "./modules/static-site"

  name                = local.name
  display_name        = local.display_name
  domain              = local.domain
  www_domain          = local.www_domain
  account_id          = local.config.aws.accountId
  acm_certificate_arn = aws_acm_certificate_validation.site.certificate_arn
  contact_origin      = local.contact_origin
  tags                = local.tags

  depends_on = [terraform_data.config_guard]
}

module "contact_api" {
  source = "./modules/contact-api"

  name             = local.name
  domain           = local.domain
  www_domain       = local.www_domain
  contact_email    = local.contact_email
  from_email       = local.from_email
  retention_days   = local.config.email.retentionDays
  default_locale   = local.config.defaultLocale
  turnstile_secret = cloudflare_turnstile_widget.contact.secret
  ses_identity_arn = aws_ses_domain_identity.site.arn

  depends_on = [terraform_data.config_guard]
}
