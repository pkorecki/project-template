# Runs without AWS or Cloudflare access:
#   terraform init -backend=false && terraform test

mock_provider "aws" {}
mock_provider "aws" {
  alias = "us_east_1"
}
mock_provider "cloudflare" {}

variables {
  cloudflare_account_id = "test-account"
  cloudflare_zone_id    = "test-zone"
  contact_forward_email = "inbox@example.com"
}

run "accepts_valid_config" {
  command = plan

  variables {
    config_file = "tests/fixtures/valid.json"
  }

  assert {
    condition     = module.static_site.bucket == "sample-app-site-123456789012"
    error_message = "The site bucket name must come from the project name and account."
  }

  assert {
    condition     = toset(module.static_site.distribution_aliases) == toset(["sample-app.test", "www.sample-app.test"])
    error_message = "The distribution must serve the apex and www domains."
  }

  assert {
    condition     = length(aws_iam_openid_connect_provider.github) == 1
    error_message = "The GitHub OIDC provider must be created by default."
  }
}

run "reuses_existing_oidc_provider" {
  command = plan

  variables {
    config_file = "tests/fixtures/shared-oidc-provider.json"
  }

  assert {
    condition     = length(aws_iam_openid_connect_provider.github) == 0
    error_message = "createOidcProvider = false must not create a second provider."
  }
}

run "rejects_example_values" {
  command = plan

  variables {
    config_file = "tests/fixtures/example-values.json"
  }

  expect_failures = [terraform_data.config_guard]
}

run "rejects_wildcard_subject" {
  command = plan

  variables {
    config_file = "tests/fixtures/wildcard-subject.json"
  }

  expect_failures = [terraform_data.config_guard]
}

run "rejects_other_branch" {
  command = plan

  variables {
    config_file = "tests/fixtures/other-branch.json"
  }

  expect_failures = [terraform_data.config_guard]
}
