# offers-api

Servidor HTTP con `node:http` (sin framework), empaquetado con esbuild en un único `apps/backend/dist/index.mjs` y desplegado con AWS CDK como Lambda Web Function.

## Estructura

| Carpeta         | Paquete               | Contenido                                 |
| --------------- | --------------------- | ----------------------------------------- |
| `apps/backend/` | `@offers-api/backend` | Servidor HTTP (dominio, servicios, repos) |
| `apps/infra/`   | `@offers-api/infra`   | Stack AWS CDK (DynamoDB + Web Function)   |

La raíz comparte Biome, TypeScript (`tsconfig.base.json`), `@types/node` y husky (git hooks).

## Requisitos

- Node >= 24
- pnpm 12.18.0
- Credenciales AWS configuradas para CDK (solo para deploy)

## Uso

```bash
pnpm install
cp apps/backend/.env.example apps/backend/.env
pnpm dev          # tsx watch en http://localhost:3000
curl localhost:3000/offers
```

El servidor escucha en `AWS_LAMBDA_HTTP_ENDPOINT` (formato `host:port`) o `0.0.0.0:3000` por defecto. Con `PROVIDER_DB=file` persiste en `apps/backend/data/`; con `PROVIDER_DB=dynamo` usa la tabla real de la cuenta AWS configurada.

## Scripts

| Script                      | Descripción                                     |
| --------------------------- | ----------------------------------------------- |
| `pnpm dev`                  | Servidor local con recarga                      |
| `pnpm build:all`            | Bundle de backend, analyzer y mailer            |
| `pnpm build:backend`        | Bundle a `apps/backend/dist/index.mjs`          |
| `pnpm typecheck`            | `tsc --noEmit` en todos los paquetes            |
| `pnpm test`                 | Tests (`node:test`) de backend e infra          |
| `pnpm infra:synth`          | Synthesizes the CDK stack                       |
| `pnpm infra:diff`           | Shows infrastructure changes                    |
| `pnpm infra:deploy`         | Deploys the CDK stack                           |
| `pnpm lint` / `pnpm format` | Biome check / fix                               |
| `pnpm deploy:lambda`        | Build + deploy DynamoDB and Lambda Web Function |

## Endpoints

| Método | Ruta      | Respuesta                         |
| ------ | --------- | --------------------------------- |
| POST   | `/offers` | `201` oferta creada / `400` error |
| GET    | `/offers` | `200` página de ofertas / `400`   |
| *      | otra      | `404 Not Found`                   |

## Deploy

`scripts/deploy.sh` compila el bundle y despliega el stack CDK:

| Variable            | Default         |
| ------------------- | --------------- |
| `AWS_PROFILE`       | `default`       |
| `AWS_REGION`        | `us-east-2`     |
| `FUNCTION_NAME`     | `hello-api-dev` |
| `OFFERS_TABLE_NAME` | `Offers`        |

Configura las credenciales de AWS y ejecuta `pnpm --filter @offers-api/infra exec cdk bootstrap` para la cuenta y región antes del primer despliegue. El stack provisiona DynamoDB y el Lambda Web Function; `pnpm infra:deploy` también compila el bundle.

```bash
FUNCTION_NAME=hello-api-prod pnpm deploy:lambda
```

## Arquitectura

Ver [ARCHITECTURE.md](ARCHITECTURE.md).
