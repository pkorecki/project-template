output "function_url" {
  description = "Endpoint the contact form posts to."
  value       = aws_lambda_function_url.contact.function_url
}
