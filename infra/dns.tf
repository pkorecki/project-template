# Website DNS in Cloudflare. Records are DNS-only (grey cloud): CloudFront
# terminates TLS, so Cloudflare proxy features such as redirect rules do not
# apply. The www redirect lives in the CloudFront function for that reason.

locals {
  acm_validation = {
    for option in aws_acm_certificate.site.domain_validation_options : option.domain_name => option
  }
}

resource "cloudflare_dns_record" "acm_validation" {
  # Fixed keys, so the plan never depends on values known only after apply.
  for_each = toset([local.domain, local.www_domain])

  zone_id = var.cloudflare_zone_id
  name    = trimsuffix(local.acm_validation[each.key].resource_record_name, ".")
  type    = local.acm_validation[each.key].resource_record_type
  content = trimsuffix(local.acm_validation[each.key].resource_record_value, ".")
  ttl     = 1
  proxied = false
  comment = "ACM validation for ${each.key}"
}

resource "cloudflare_dns_record" "site" {
  for_each = toset([local.domain, local.www_domain])

  zone_id = var.cloudflare_zone_id
  name    = each.key
  type    = "CNAME"
  content = module.static_site.distribution_domain_name
  ttl     = 1
  proxied = false
  comment = "CloudFront distribution"
}
