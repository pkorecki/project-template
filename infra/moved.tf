# The resources below moved from the flat root into modules. These blocks tell
# Terraform to rename them in state instead of destroying and recreating them.
# After the first successful apply, they can be removed.

moved {
  from = aws_s3_bucket.site
  to   = module.static_site.aws_s3_bucket.site
}

moved {
  from = aws_s3_bucket_ownership_controls.site
  to   = module.static_site.aws_s3_bucket_ownership_controls.site
}

moved {
  from = aws_s3_bucket_public_access_block.site
  to   = module.static_site.aws_s3_bucket_public_access_block.site
}

moved {
  from = aws_s3_bucket_server_side_encryption_configuration.site
  to   = module.static_site.aws_s3_bucket_server_side_encryption_configuration.site
}

moved {
  from = aws_s3_bucket_policy.site
  to   = module.static_site.aws_s3_bucket_policy.site
}

moved {
  from = aws_cloudfront_origin_access_control.site
  to   = module.static_site.aws_cloudfront_origin_access_control.site
}

moved {
  from = aws_cloudfront_function.site
  to   = module.static_site.aws_cloudfront_function.site
}

moved {
  from = aws_cloudfront_distribution.site
  to   = module.static_site.aws_cloudfront_distribution.site
}

moved {
  from = aws_dynamodb_table.submissions
  to   = module.contact_api.aws_dynamodb_table.submissions
}

moved {
  from = aws_cloudwatch_log_group.contact
  to   = module.contact_api.aws_cloudwatch_log_group.contact
}

moved {
  from = aws_iam_role.contact
  to   = module.contact_api.aws_iam_role.contact
}

moved {
  from = aws_iam_role_policy_attachment.contact_logs
  to   = module.contact_api.aws_iam_role_policy_attachment.contact_logs
}

moved {
  from = aws_iam_role_policy.contact
  to   = module.contact_api.aws_iam_role_policy.contact
}

moved {
  from = aws_lambda_function.contact
  to   = module.contact_api.aws_lambda_function.contact
}

moved {
  from = aws_lambda_function_url.contact
  to   = module.contact_api.aws_lambda_function_url.contact
}

moved {
  from = aws_lambda_permission.contact_url
  to   = module.contact_api.aws_lambda_permission.contact_url
}

moved {
  from = aws_lambda_permission.contact_invoke
  to   = module.contact_api.aws_lambda_permission.contact_invoke
}
