# TLS certificate for CloudFront. ACM certificates used by CloudFront must
# live in us-east-1, so it stays here in the root and the static-site module
# receives its ARN. The validation records are created in dns.tf.
resource "aws_acm_certificate" "site" {
  provider = aws.us_east_1

  domain_name               = local.domain
  subject_alternative_names = [local.www_domain]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [terraform_data.config_guard]
}

resource "aws_acm_certificate_validation" "site" {
  provider = aws.us_east_1

  certificate_arn         = aws_acm_certificate.site.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.acm_validation : record.name]
}
