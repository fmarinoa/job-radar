#!/usr/bin/env bash
# Token: ofk_ + 32 bytes aleatorios en base64url (43 chars). Hash: sha256:<hex>.
set -euo pipefail

T="ofk_$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')"
echo "TOKEN=$T"
echo "HASH=sha256:$(printf %s "$T" | openssl dgst -sha256 -hex | awk '{print $NF}')"
