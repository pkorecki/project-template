# Run once per project to create the bucket for the main Terraform state.
# This stack keeps its own state locally, so back up its terraform.tfstate.

terraform {
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }
}

locals {
  config = jsondecode(file("${path.module}/../../project.config.json"))
}

provider "aws" {
  region              = local.config.aws.region
  allowed_account_ids = [local.config.aws.accountId]

  default_tags {
    tags = {
      Project   = local.config.name
      ManagedBy = "terraform"
      Purpose   = "terraform-state"
    }
  }
}

resource "aws_s3_bucket" "state" {
  # Bucket names are global, so the account ID keeps this one unique.
  bucket = "${local.config.name}-tfstate-${local.config.aws.accountId}"

  lifecycle {
    prevent_destroy = true

    precondition {
      condition     = local.config.name != "example-project" && local.config.aws.accountId != "000000000000"
      error_message = "project.config.json still has example values. Set name and aws.accountId first."
    }
  }
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket = aws_s3_bucket.state.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "state" {
  bucket = aws_s3_bucket.state.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

output "backend_config" {
  description = "Content for ../backend.hcl."
  value       = <<-EOT
    bucket       = "${aws_s3_bucket.state.bucket}"
    key          = "site/terraform.tfstate"
    region       = "${local.config.aws.region}"
    encrypt      = true
    use_lockfile = true
  EOT
}
