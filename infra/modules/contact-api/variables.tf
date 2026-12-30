variable "name" {
  description = "Base name for AWS resources, from project.config.json name."
  type        = string
}

variable "domain" {
  description = "Apex domain, used for CORS origins and the SITE_NAME environment variable."
  type        = string
}

variable "www_domain" {
  description = "www subdomain, allowed as a CORS origin."
  type        = string
}

variable "contact_email" {
  description = "Public contact address the form sends to."
  type        = string
}

variable "from_email" {
  description = "Verified sender address for outgoing mail."
  type        = string
}

variable "retention_days" {
  description = "Days submissions are kept before the DynamoDB TTL deletes them."
  type        = number
}

variable "default_locale" {
  description = "Locale used when the browser sends none."
  type        = string
}

variable "turnstile_secret" {
  description = "Turnstile secret key, checked by the handler before it sends or stores anything."
  type        = string
  sensitive   = true
}

variable "ses_identity_arn" {
  description = "ARN of the SES domain identity the Lambda may send from."
  type        = string
}
