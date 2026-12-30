# Captcha for the contact form. The widget stays here in the root (Cloudflare)
# while the contact-api module receives only its secret.
resource "cloudflare_turnstile_widget" "contact" {
  account_id = var.cloudflare_account_id
  name       = "${local.display_name} contact form"
  domains    = [local.domain, local.www_domain]
  mode       = "managed"
  region     = "world"
}
