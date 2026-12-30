# Contact form backend: Lambda Function URL, DynamoDB table and IAM.
# The Turnstile widget and the SES identity live outside the module; only the
# secret and the identity ARN are passed in, so this module stays AWS-only.

locals {
  contact_function = "${var.name}-contact"
}

resource "aws_dynamodb_table" "submissions" {
  name         = "${var.name}-contact-submissions"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }
}

data "archive_file" "contact" {
  type        = "zip"
  source_dir  = "${path.module}/lambda"
  output_path = "${path.module}/build/contact.zip"
  excludes    = ["index.test.mjs"]
}

resource "aws_cloudwatch_log_group" "contact" {
  name              = "/aws/lambda/${local.contact_function}"
  retention_in_days = 14
}

resource "aws_iam_role" "contact" {
  name = local.contact_function

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Principal = { Service = "lambda.amazonaws.com" }
        Action    = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "contact_logs" {
  role       = aws_iam_role.contact.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "contact" {
  name = "contact-form"
  role = aws_iam_role.contact.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "StoreSubmissions"
        Effect   = "Allow"
        Action   = ["dynamodb:PutItem"]
        Resource = aws_dynamodb_table.submissions.arn
      },
      {
        Sid      = "SendEmail"
        Effect   = "Allow"
        Action   = ["ses:SendEmail", "ses:SendRawEmail"]
        Resource = var.ses_identity_arn
      }
    ]
  })
}

resource "aws_lambda_function" "contact" {
  function_name    = local.contact_function
  role             = aws_iam_role.contact.arn
  runtime          = "nodejs22.x"
  handler          = "index.handler"
  architectures    = ["arm64"]
  filename         = data.archive_file.contact.output_path
  source_code_hash = data.archive_file.contact.output_base64sha256
  timeout          = 15
  memory_size      = 256

  environment {
    variables = {
      SITE_NAME        = var.domain
      CONTACT_EMAIL    = var.contact_email
      FROM_EMAIL       = var.from_email
      TABLE_NAME       = aws_dynamodb_table.submissions.name
      RETENTION_DAYS   = var.retention_days
      DEFAULT_LOCALE   = var.default_locale
      TURNSTILE_SECRET = var.turnstile_secret
    }
  }

  depends_on = [
    aws_iam_role_policy.contact,
    aws_cloudwatch_log_group.contact,
  ]
}

# Public on purpose: the browser posts here directly. The handler checks
# Turnstile before it sends or stores anything.
resource "aws_lambda_function_url" "contact" {
  function_name      = aws_lambda_function.contact.function_name
  authorization_type = "NONE"
  invoke_mode        = "BUFFERED"

  cors {
    allow_credentials = false
    allow_headers     = ["content-type"]
    allow_methods     = ["POST"]
    allow_origins     = ["https://${var.domain}", "https://${var.www_domain}"]
    max_age           = 600
  }
}

# A public Function URL needs both permissions.
resource "aws_lambda_permission" "contact_url" {
  statement_id           = "AllowPublicFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.contact.function_name
  principal              = "*"
  function_url_auth_type = "NONE"
}

resource "aws_lambda_permission" "contact_invoke" {
  statement_id             = "AllowInvokeViaFunctionUrl"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.contact.function_name
  principal                = "*"
  invoked_via_function_url = true
}
