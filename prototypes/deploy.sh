#!/usr/bin/env bash
# Deploy the design prototypes to a private S3 bucket behind CloudFront + Basic Auth.
#
# Usage:
#   ./deploy.sh                 # deploy infra (CloudFormation) + upload site/ + invalidate cache
#   ./deploy.sh --content-only  # just upload site/ + invalidate (skip CloudFormation)
#
# Env overrides: STAGE (default dev), AWS_PROFILE_NAME (default animl)
#
# Credentials: an SSM SecureString holding "username:password", e.g.
#   aws ssm put-parameter --name /animl/prototypes/basic-auth --type SecureString \
#     --value 'animl:<password>' --profile animl --region us-west-2
# Only a SHA-256 hash of the resulting Authorization header is sent to AWS/CloudFormation.
set -euo pipefail

cd "$(dirname "$0")"
STAGE="${STAGE:-dev}"
PROFILE="${AWS_PROFILE_NAME:-animl}"
REGION="us-west-2"
PARAM_NAME="/animl/prototypes/basic-auth"
STACK="animl-prototypes-${STAGE}"
SLS="../node_modules/.bin/serverless"
AWS=(aws --profile "$PROFILE" --region "$REGION")

if [[ "${1:-}" != "--content-only" ]]; then
  [[ -x "$SLS" ]] || { echo "Serverless not found at ${SLS} - run 'npm install' in animl-frontend first." >&2; exit 1; }

  cred="$("${AWS[@]}" ssm get-parameter --name "$PARAM_NAME" --with-decryption \
    --query Parameter.Value --output text 2>/dev/null)" || {
    echo "Could not read SSM parameter $PARAM_NAME. Create it with:" >&2
    echo "  aws ssm put-parameter --name $PARAM_NAME --type SecureString --value 'user:password' --profile $PROFILE --region $REGION" >&2
    exit 1
  }
  [[ "$cred" == *:* ]] || { echo "SSM parameter must be in the form user:password" >&2; exit 1; }
  auth_hash="$(printf 'Basic %s' "$(printf '%s' "$cred" | base64 | tr -d '\n')" | shasum -a 256 | cut -d' ' -f1)"
  unset cred

  echo "Deploying infrastructure (${STACK})..."
  AWS_PROFILE_NAME="$PROFILE" "$SLS" deploy --stage "$STAGE" --param="authHash=${auth_hash}"
fi

output() {
  "${AWS[@]}" cloudformation describe-stacks --stack-name "$STACK" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
BUCKET="$(output PrototypesBucketName)"
DIST_ID="$(output PrototypesDistributionId)"
URL="$(output PrototypesUrl)"

echo "Uploading site/ to s3://${BUCKET}..."
"${AWS[@]}" s3 sync site/ "s3://$BUCKET" --delete --exclude ".DS_Store" --cache-control "max-age=60"

echo "Invalidating CloudFront cache..."
"${AWS[@]}" cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" \
  --query Invalidation.Id --output text >/dev/null

echo "Done: ${URL}"
