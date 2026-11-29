#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT="${1:?usage: deploy.sh <dev|prod> [cdk args]}"
shift
export ENVIRONMENT
export AWS_PROFILE="${AWS_PROFILE:-default}"
export AWS_REGION="${AWS_REGION:-us-east-2}"

rm -rf dist
pnpm build
pnpm --filter @offers-api/infra exec cdk deploy --require-approval never "$@"
