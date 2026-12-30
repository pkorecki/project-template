# Deployment access for GitHub Actions through OIDC. No AWS keys are stored.

locals {
  github_oidc_url = "https://token.actions.githubusercontent.com"

  github_oidc_provider_arn = (
    local.config.github.createOidcProvider
    ? one(aws_iam_openid_connect_provider.github[*].arn)
    : one(data.aws_iam_openid_connect_provider.github[*].arn)
  )
}

# An AWS account can hold only one provider per URL. Set createOidcProvider to
# false when another project in the account already created it.
resource "aws_iam_openid_connect_provider" "github" {
  count = local.config.github.createOidcProvider ? 1 : 0

  url            = local.github_oidc_url
  client_id_list = ["sts.amazonaws.com"]

  depends_on = [terraform_data.config_guard]
}

data "aws_iam_openid_connect_provider" "github" {
  count = local.config.github.createOidcProvider ? 0 : 1

  url = local.github_oidc_url
}

resource "aws_iam_role" "deploy" {
  name        = "${local.name}-site-deploy"
  description = "Deploys the website from GitHub Actions on main"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "GitHubMainBranch"
        Effect    = "Allow"
        Principal = { Federated = local.github_oidc_provider_arn }
        Action    = "sts:AssumeRoleWithWebIdentity"
        Condition = {
          StringEquals = {
            "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
            "token.actions.githubusercontent.com:sub" = local.config.github.oidcSubject
          }
        }
      }
    ]
  })

  depends_on = [terraform_data.config_guard]
}

resource "aws_iam_role_policy" "deploy" {
  name = "site-deploy"
  role = aws_iam_role.deploy.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "ListSiteBucket"
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = module.static_site.bucket_arn
      },
      {
        Sid    = "ManageSiteObjects"
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
          "s3:AbortMultipartUpload",
          "s3:ListMultipartUploadParts",
        ]
        Resource = "${module.static_site.bucket_arn}/*"
      },
      {
        Sid      = "InvalidateCache"
        Effect   = "Allow"
        Action   = ["cloudfront:CreateInvalidation"]
        Resource = module.static_site.distribution_arn
      },
    ]
  })
}
