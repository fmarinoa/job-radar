#!/usr/bin/env bash
# Genera token + hash para un cliente, guarda el hash en el secret
# API_KEY_HASH_<CLIENTE> del repo actual y copia el token al portapapeles.
# Con --ssm no copia nada: guarda el token como SecureString en
# /offers-api/<env>/<cliente>-token (SSM, clave por defecto de AWS).
# El token nunca se imprime. Uso: scripts/set-client-key.sh <cliente> [environment] [--ssm]
# Sin environment escribe el secret del repo (prod); con `dev`, el del environment.
# Con --ssm el environment es obligatorio (dev|prod): debe coincidir con el del secret.
set -euo pipefail

SSM=0
POS=()
for ARG in "$@"; do
  if [[ "$ARG" == --ssm ]]; then SSM=1; else POS+=("$ARG"); fi
done
NAME="${POS[0]:?usage: set-client-key.sh <client> [environment] [--ssm] (letters, digits, _; must match clients.json)}"
ENV_NAME="${POS[1]:-}"
[[ "$NAME" =~ ^[A-Za-z0-9_]+$ ]] || { echo "invalid client name '$NAME'" >&2; exit 1; }
if [[ $SSM == 1 ]]; then
  [[ "$ENV_NAME" == dev || "$ENV_NAME" == prod ]] || { echo "--ssm requires environment dev|prod" >&2; exit 1; }
  command -v aws >/dev/null || { echo "aws CLI not found" >&2; exit 1; }
else
  command -v pbcopy >/dev/null || { echo "pbcopy not found (macOS only)" >&2; exit 1; }
fi

OUT="$(bash "$(dirname "$0")/generate-token.sh")"
TOKEN="$(sed -n 's/^TOKEN=//p' <<<"$OUT")"
HASH="$(sed -n 's/^HASH=//p' <<<"$OUT")"
SECRET="API_KEY_HASH_$(tr '[:lower:]' '[:upper:]' <<<"$NAME")"

printf %s "$HASH" | gh secret set "$SECRET" ${ENV_NAME:+--env "$ENV_NAME"}

if [[ $SSM == 1 ]]; then
  PARAM="/offers-api/$ENV_NAME/$NAME-token"
  REGION="${AWS_REGION:-us-east-2}"
  # El token viaja en un archivo temporal (no en argv, visible en `ps`); se borra al salir.
  PAYLOAD="$(mktemp)"
  trap 'rm -f "$PAYLOAD"' EXIT
  chmod 600 "$PAYLOAD"
  # Nombre y token son seguros para JSON (solo [A-Za-z0-9_-]), así que no hace falta escapar.
  printf '{"Name":"%s","Value":"%s","Type":"SecureString","Overwrite":true}' "$PARAM" "$TOKEN" >"$PAYLOAD"
  if ! aws ssm put-parameter --region "$REGION" --cli-input-json "file://$PAYLOAD" >/dev/null; then
    echo "failed to store $PARAM in SSM. The GitHub secret $SECRET was already updated: rerun to regenerate both." >&2
    exit 1
  fi
  echo "SSM parameter $PARAM stored (SecureString). Secret $SECRET set. Renew expirationDate in lib/config/clients.json."
else
  printf %s "$TOKEN" | pbcopy
  echo "Secret $SECRET set. Token for '$NAME' copied to clipboard; store it in the client and renew expirationDate in lib/config/clients.json."
fi
