# Outgoing mail: SES domain identity with DKIM.
# Incoming mail: Cloudflare Email Routing to a private inbox.

resource "aws_ses_domain_identity" "site" {
  domain = local.domain

  depends_on = [terraform_data.config_guard]
}

resource "aws_ses_domain_dkim" "site" {
  domain = aws_ses_domain_identity.site.domain
}

resource "cloudflare_dns_record" "ses_verification" {
  zone_id = var.cloudflare_zone_id
  name    = "_amazonses.${local.domain}"
  type    = "TXT"
  content = aws_ses_domain_identity.site.verification_token
  ttl     = 1
  proxied = false
  comment = "SES domain verification"
}

resource "cloudflare_dns_record" "ses_dkim" {
  # SES always issues three tokens, known only after the identity exists.
  count = 3

  zone_id = var.cloudflare_zone_id
  name    = "${aws_ses_domain_dkim.site.dkim_tokens[count.index]}._domainkey.${local.domain}"
  type    = "CNAME"
  content = "${aws_ses_domain_dkim.site.dkim_tokens[count.index]}.dkim.amazonses.com"
  ttl     = 1
  proxied = false
  comment = "SES DKIM"
}

resource "aws_ses_domain_identity_verification" "site" {
  domain     = aws_ses_domain_identity.site.domain
  depends_on = [cloudflare_dns_record.ses_verification]
}

# Enable Email Routing once in the Cloudflare dashboard first. The provider can
# manage the address and the rule, but not switch the feature on.
resource "cloudflare_email_routing_address" "contact" {
  account_id = var.cloudflare_account_id
  email      = var.contact_forward_email
}

resource "cloudflare_email_routing_rule" "contact" {
  zone_id = var.cloudflare_zone_id
  name    = "Forward ${local.contact_email}"
  enabled = true

  matchers = [
    {
      type  = "literal"
      field = "to"
      value = local.contact_email
    }
  ]

  actions = [
    {
      type  = "forward"
      value = [cloudflare_email_routing_address.contact.email]
    }
  ]
}
