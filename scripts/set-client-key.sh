#!/usr/bin/env bash
# Genera token + hash para un cliente, guarda el hash en el secret
# API_KEY_HASH_<CLIENTE> del repo actual y copia el token al portapapeles.
# El token nunca se imprime. Uso: scripts/set-client-key.sh <cliente> [environment]
# Sin environment escribe el secret del repo (prod); con `dev`, el del environment.
set -euo pipefail

NAME="${1:?usage: set-client-key.sh <client> (letters, digits, _; must match clients.json)}"
[[ "$NAME" =~ ^[A-Za-z0-9_]+$ ]] || { echo "invalid client name '$NAME'" >&2; exit 1; }
command -v pbcopy >/dev/null || { echo "pbcopy not found (macOS only)" >&2; exit 1; }

OUT="$(bash "$(dirname "$0")/generate-token.sh")"
TOKEN="$(sed -n 's/^TOKEN=//p' <<<"$OUT")"
HASH="$(sed -n 's/^HASH=//p' <<<"$OUT")"
SECRET="API_KEY_HASH_$(tr '[:lower:]' '[:upper:]' <<<"$NAME")"

printf %s "$HASH" | gh secret set "$SECRET" ${2:+--env "$2"}
printf %s "$TOKEN" | pbcopy
echo "Secret $SECRET set. Token for '$NAME' copied to clipboard; store it in the client and renew expirationDate in lib/config/clients.json."
