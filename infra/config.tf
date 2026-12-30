# Project values come from ../project.config.json, which the website reads too.
locals {
  config = jsondecode(file("${path.module}/${var.config_file}"))

  name          = local.config.name
  display_name  = local.config.displayName
  region        = local.config.aws.region
  domain        = local.config.domain
  www_domain    = "www.${local.config.domain}"
  contact_email = "${local.config.email.contact}@${local.config.domain}"
  from_email    = "${local.config.email.sender}@${local.config.domain}"

  tags = {
    Project   = local.name
    ManagedBy = "terraform"
  }

  # Accepts both GitHub subject formats: the immutable one with numeric IDs and
  # the older one without them. Never a wildcard, never another branch.
  github_subject_pattern = format(
    "^repo:%s(@[0-9]+)?:ref:refs/heads/main$",
    replace(replace(local.config.github.repository, ".", "\\."), "/", "(@[0-9]+)?/")
  )
}

resource "terraform_data" "config_guard" {
  input = local.name

  lifecycle {
    precondition {
      condition = (
        local.config.name != "example-project" &&
        local.config.domain != "example.com" &&
        local.config.aws.accountId != "000000000000" &&
        !startswith(local.config.github.repository, "example-owner/")
      )
      error_message = "project.config.json still has example values. Set name, domain, aws.accountId, github.repository and github.oidcSubject."
    }

    precondition {
      condition     = can(regex("^[a-z][a-z0-9-]{1,28}[a-z0-9]$", local.config.name))
      error_message = "name must be 3-30 lowercase letters, digits or hyphens, because it becomes part of AWS resource names."
    }

    precondition {
      condition     = can(regex(local.github_subject_pattern, local.config.github.oidcSubject))
      error_message = "github.oidcSubject must name github.repository and end with :ref:refs/heads/main, without wildcards. See RUNBOOK.md, step 1."
    }

    precondition {
      condition     = contains(local.config.locales, local.config.defaultLocale)
      error_message = "defaultLocale must be one of locales."
    }
  }
}
