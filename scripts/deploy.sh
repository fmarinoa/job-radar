#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE="${AWS_PROFILE:-default}"
export AWS_REGION="${AWS_REGION:-us-east-2}"
FUNCTION_NAME="${FUNCTION_NAME:-hello-api-dev}"

rm -rf dist
pnpm build

aws lambda-web deploy \
  --name "$FUNCTION_NAME" \
  --code ./dist \
  --entry-point index.mjs \
  --auth-type ApplicationManaged \
  "$@"
