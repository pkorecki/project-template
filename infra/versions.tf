terraform {
  # 1.11 is the first release where S3 lock files are generally available.
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }

  # Backend blocks cannot read variables. ./bootstrap writes the settings:
  #   terraform init -backend-config=backend.hcl
  backend "s3" {}
}
