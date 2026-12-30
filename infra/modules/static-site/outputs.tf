output "bucket" {
  description = "Name of the bucket that holds the built website."
  value       = aws_s3_bucket.site.bucket
}

output "bucket_arn" {
  description = "ARN of the site bucket, for IAM policies."
  value       = aws_s3_bucket.site.arn
}

output "distribution_id" {
  description = "CloudFront distribution to invalidate after a deployment."
  value       = aws_cloudfront_distribution.site.id
}

output "distribution_domain_name" {
  description = "CloudFront domain name the DNS records point at."
  value       = aws_cloudfront_distribution.site.domain_name
}

output "distribution_arn" {
  description = "ARN of the CloudFront distribution, for IAM policies."
  value       = aws_cloudfront_distribution.site.arn
}

output "distribution_aliases" {
  description = "Domains the distribution serves (apex and www)."
  value       = aws_cloudfront_distribution.site.aliases
}
