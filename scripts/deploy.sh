#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT="${1:?usage: deploy.sh <dev|prod> [cdk args]}"
shift
export ENVIRONMENT
export AWS_PROFILE="${AWS_PROFILE:-default}"
export AWS_REGION="${AWS_REGION:-us-east-2}"

rm -rf apps/backend/dist apps/analyzer/dist apps/mailer/dist
pnpm build:all
pnpm --filter @offers-api/infra exec cdk deploy --all --require-approval never "$@"
