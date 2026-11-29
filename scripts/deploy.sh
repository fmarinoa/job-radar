#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE="${AWS_PROFILE:-default}"
export AWS_REGION="${AWS_REGION:-us-east-2}"
FUNCTION_NAME="${FUNCTION_NAME:-hello-api-dev}"
OFFERS_TABLE_NAME="${OFFERS_TABLE_NAME:-Offers}"

rm -rf dist
pnpm build
pnpm --filter @lambda-web-fn/infra exec cdk deploy --require-approval never "$@"
