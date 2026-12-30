# Cookieless page statistics. The site adds the script itself, because
# Cloudflare cannot inject it into DNS-only traffic.
resource "cloudflare_web_analytics_site" "site" {
  account_id   = var.cloudflare_account_id
  zone_tag     = var.cloudflare_zone_id
  host         = local.domain
  auto_install = false
}
