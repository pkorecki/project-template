#!/usr/bin/env bash
# Builds the site, uploads it to S3 and refreshes CloudFront.
# GitHub Actions passes the settings as environment variables. On a developer
# machine they come from `terraform output`.
set -euo pipefail

SITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INFRA_DIR="$(cd "$SITE_DIR/../infra" && pwd)"

# setting NAME terraform_output: keeps an existing value or asks Terraform.
setting() {
  local name="$1" output="$2"
  if [[ -z "${!name:-}" ]]; then
    printf -v "$name" '%s' "$(terraform -chdir="$INFRA_DIR" output -raw "$output" 2>/dev/null || true)"
  fi
  export "${name?}"
}

setting SITE_BUCKET site_bucket
setting CLOUDFRONT_DISTRIBUTION_ID cloudfront_distribution_id
setting PUBLIC_CONTACT_ENDPOINT contact_function_url
setting PUBLIC_TURNSTILE_SITE_KEY turnstile_site_key
setting PUBLIC_CF_BEACON_TOKEN cf_beacon_token

for name in SITE_BUCKET CLOUDFRONT_DISTRIBUTION_ID PUBLIC_CONTACT_ENDPOINT \
  PUBLIC_TURNSTILE_SITE_KEY PUBLIC_CF_BEACON_TOKEN; do
  if [[ -z "${!name}" ]]; then
    echo "$name is not set. Export it or run 'terraform apply' in $INFRA_DIR." >&2
    exit 1
  fi
done

cd "$SITE_DIR"
npm run build

# Files in _astro/ have a content hash in their name, so browsers can keep them.
# New ones go up before the HTML that uses them; old ones go last.
sync_assets() {
  aws s3 sync dist/_astro/ "s3://$SITE_BUCKET/_astro/" --only-show-errors \
    --cache-control "public, max-age=31536000, immutable" "$@"
}

sync_assets
aws s3 sync dist/ "s3://$SITE_BUCKET/" --only-show-errors --delete \
  --exclude "_astro/*" --cache-control "public, max-age=0, must-revalidate"
aws cloudfront create-invalidation --distribution-id "$CLOUDFRONT_DISTRIBUTION_ID" \
  --paths "/*" --query "Invalidation.Id" --output text
sync_assets --delete

echo "Deployed $(node -p "'https://' + require('../project.config.json').domain")"
