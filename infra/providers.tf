provider "aws" {
  region = local.region

  # Stops Terraform when the active AWS profile belongs to another account.
  allowed_account_ids = [local.config.aws.accountId]

  default_tags {
    tags = local.tags
  }
}

# CloudFront only accepts ACM certificates issued in us-east-1.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  allowed_account_ids = [local.config.aws.accountId]

  default_tags {
    tags = local.tags
  }
}

# Reads the token from CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
