# lambda-web-fn

Servidor HTTP mínimo con `node:http` (sin framework ni dependencias runtime), empaquetado con esbuild en un único `dist/index.mjs` y desplegado en AWS Lambda vía `aws lambda-web deploy`.

## Requisitos

- Node >= 24
- pnpm 12.18.0
- AWS CLI con credenciales configuradas (solo para deploy)

## Uso

```bash
pnpm install
pnpm dev          # tsx watch en http://localhost:3000
curl localhost:3000/hello
```

El servidor escucha en `AWS_LAMBDA_HTTP_ENDPOINT` (formato `host:port`) o `0.0.0.0:3000` por defecto.

## Scripts

| Script                      | Descripción                |
| --------------------------- | -------------------------- |
| `pnpm dev`                  | Servidor local con recarga |
| `pnpm build`                | Bundle a `dist/index.mjs`  |
| `pnpm typecheck`            | `tsc --noEmit`             |
| `pnpm lint` / `pnpm format` | Biome check / fix          |
| `pnpm deploy:lambda`        | Build + deploy a Lambda    |

## Endpoints

| Método | Ruta     | Respuesta                         |
| ------ | -------- | --------------------------------- |
| GET    | `/hello` | `200` JSON `{ "message": "..." }` |
| *      | otra     | `404 Not Found`                   |

## Deploy

`scripts/deploy.sh` acepta variables de entorno:

| Variable        | Default         |
| --------------- | --------------- |
| `AWS_PROFILE`   | `default`       |
| `AWS_REGION`    | `us-east-2`     |
| `FUNCTION_NAME` | `hello-api-dev` |

Argumentos extra se pasan a `aws lambda-web deploy`.

```bash
FUNCTION_NAME=hello-api-prod pnpm deploy:lambda
```

## Arquitectura

Ver [ARCHITECTURE.md](ARCHITECTURE.md).
