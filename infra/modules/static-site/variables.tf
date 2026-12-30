variable "name" {
  description = "Base name for AWS resources, from project.config.json name."
  type        = string
}

variable "display_name" {
  description = "Human-readable project name for comments and descriptions."
  type        = string
}

variable "domain" {
  description = "Apex domain the site serves."
  type        = string
}

variable "www_domain" {
  description = "www subdomain, redirected to the apex by the edge function."
  type        = string
}

variable "account_id" {
  description = "AWS account ID, kept in the bucket name to make it globally unique."
  type        = string
}

variable "acm_certificate_arn" {
  description = "Validated ACM certificate ARN for the domain and www_domain. Created outside this module because CloudFront certificates must live in us-east-1 and their DNS validation records are created in Cloudflare."
  type        = string
}

variable "contact_origin" {
  description = "Contact form origin without a trailing slash, added to the content security policy."
  type        = string
}

variable "tags" {
  description = "Common tags applied to resources that support them."
  type        = map(string)
  default     = {}
}
