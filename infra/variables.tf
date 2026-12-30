variable "config_file" {
  description = "Project configuration, relative to this directory. Only the tests change it."
  type        = string
  default     = "../project.config.json"
}

variable "cloudflare_account_id" {
  description = "Cloudflare account that owns the Turnstile widget, Web Analytics site and forwarding address."
  type        = string
}

variable "cloudflare_zone_id" {
  description = "Cloudflare zone of the project domain."
  type        = string
}

variable "contact_forward_email" {
  description = "Inbox that receives mail sent to the public contact address. Cloudflare sends it a verification email."
  type        = string
}
