# Arquitectura

Monorepo pnpm (`pnpm-workspace.yaml` → `apps/*`):

| Paquete               | Carpeta         | Rol                                            |
| --------------------- | --------------- | ---------------------------------------------- |
| `@offers-api/backend` | `apps/backend/` | Servidor HTTP; `pnpm build` genera `dist/`.    |
| `@offers-api/infra`   | `apps/infra/`   | App AWS CDK; empaqueta `dist/` como el código. |

La raíz comparte las herramientas comunes: Biome, TypeScript y `@types/node`. Ambos paquetes extienden `tsconfig.base.json`, y los scripts de la raíz delegan con `pnpm --filter`. Las rutas `src/` y `data/` son relativas a `apps/backend/`; `dist/` está en la raíz.

Servidor HTTP con `node:http` y router manual, sin framework. La aplicación se compila como un bundle ESM para Node.js 24 en `dist/index.mjs`; `src/serve.ts` es el punto de entrada y no exporta un handler de Lambda.

## Capas

El repo sigue Domain-Driven Design (DDD): el dominio es el centro y las demás capas dependen de él, nunca al revés.

| Capa           | Carpeta                            | Rol                                                                                                                                        |
| -------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain         | `src/domains/`                     | Entidades (`Offer`, `OfferAnalyzed`, `Employer`, `Recruiter`, `OfferFilter`) con reglas de negocio y validación (zod). Sin dependencias de infraestructura. |
| Application    | `src/services/`                    | Casos de uso. `Service` es la interfaz; `ServiceImp` orquesta dominio y repositorio.                                                       |
| Infrastructure | `src/repository/`                  | `DbRepository` es el puerto; sus adaptadores gestionan DynamoDB y JSONL.                                                                   |
| Interface      | `src/controllers/`, `src/serve.ts` | Entrada HTTP: parsea la request, construye entidades de dominio y delega al servicio.                                                      |

Cada capa de composición (`src/repository/`, `src/services/` y `src/controllers/`) exporta una instancia singleton desde su `index.ts`. Los controllers y servicios dependen de interfaces, no de implementaciones concretas de las capas inferiores.

## Persistencia

`PROVIDER_DB` selecciona el repositorio en `src/repository/DbRepositoryFactory.ts`:

- `file`: `FileRepositoryImp` guarda ofertas como JSON Lines en `data/filesystem/<OFFERS_TABLE_NAME>.jsonl`, relativo al directorio de trabajo (`apps/backend/` con `pnpm dev`). Crea el directorio si hace falta y serializa las operaciones de lectura/escritura dentro del proceso. Al consultar, ordena por fecha de publicación descendente y usa un token opaco base64url para paginar.
- `dynamo`: `DynamoRepositoryImp` usa AWS SDK v3 con la configuración por defecto del SDK (credenciales y región del entorno) y la tabla indicada por `OFFERS_TABLE_NAME`. El cliente omite valores `undefined` al serializar. No hay DynamoDB simulado: en local apunta a la tabla real de la cuenta configurada.

Ambos adaptadores comparten `marshalOffer` y `unmarshalOffer`: al guardar se genera un UUID y `creationDate`; al leer se reconstruye la entidad `Offer`. Las ofertas se crean con `analyzed=false`; un atributo ausente cuenta como `false`. Cada update fija `updateDate` (epoch millis); las ofertas recién creadas no lo tienen.

## Infraestructura

`apps/infra/` es una aplicación AWS CDK. `bin/app.ts` importa `lib/config/` (`environment.ts` valida `ENVIRONMENT`, `dev` o `prod`, obligatoria; `clients.ts` valida las apps cliente) y crea `LambdaWebStack` (`lib/LambdaWebStack.ts`) como `LambdaWebStackDev` / `LambdaWebStackProd`. El stack solo compone los constructs de `lib/constructs/`, uno por archivo:

- `dynamodb/OffersTable.ts`: tabla `OffersDev` / `OffersProd`, clave primaria `id`, GSI `publishedMonthIndex` sobre `publishedMonth` y `publishedDate`, `PAY_PER_REQUEST` y `RemovalPolicy.RETAIN`.
- `logs/WebFunctionLogGroup.ts`: log group `/aws/lambda/web/<función>`, retención de 1 mes y `RemovalPolicy.DESTROY`.
- `lambda/OffersWebFunction.ts`: Lambda Web Function `OffersLambdaDev` / `OffersLambdaProd`, Node.js 24, con el código de `dist/`, `PROVIDER_DB=dynamo` y permisos de lectura/escritura sobre la tabla. El endpoint se llama como el ambiente (`dev` o `prod`).

La salida `WebFunctionEndpoint` expone la URL pública. Para ver logs: `aws logs tail /aws/lambda/web/OffersLambdaDev --follow`. `pnpm deploy:lambda` (`scripts/deploy.sh dev`, local) y GitHub Actions compilan el backend y ejecutan `cdk deploy` dentro de `apps/infra/`. En CI, un push a `main` corre `.github/workflows/deploy.yml`, que llama a `deploy-env.yml` por environment de GitHub: `dev` automático y luego `prod` con aprobación manual.

El rol OIDC de CI (`offers-api-github-actions`, ARN en el secret `AWS_ROLE_ARN`) está en `lib/GithubDeployStack.ts`, una app CDK aparte (`bin/github.ts`) que se despliega a mano: `pnpm --filter @offers-api/infra exec cdk deploy -a "tsx bin/github.ts"`. Solo lo asumen jobs de los environments `dev` y `prod`.

## Configuración y ejecución

Las variables de entorno del backend están declaradas en `src/env.d.ts`:

- `PROVIDER_DB`: `file` o `dynamo`.
- `OFFERS_TABLE_NAME`: nombre de la tabla y base para el archivo JSONL local.
- `API_CLIENTS` (runtime del backend): JSON `[{"name":"<app>","hash":"sha256:<hex del token>","expirationDate":<epoch millis>}]`, una entrada por aplicación. `serve.ts` responde 401 JSON a toda request sin un Bearer que coincida (compara con `timingSafeEqual`), registra `client='<app>'` en cada request y, si la variable falta, todo da 401. En CDK no se escribe a mano: `apps/infra/lib/config/clients.ts` arma el JSON desde la lista `apps/infra/lib/config/clients.json` (con `expirationDate` ISO 8601, que CDK convierte a epoch millis para el backend; si ya venció el synth y el deploy lo registran con `[WARN]` pero lo mantienen, y el backend responde 401 y loguea `token expired` al vencer) leyendo `API_KEY_HASH_<NOMBRE>` por app (hoy `API_KEY_HASH_SCRAPER`, secret de GitHub del mismo nombre: el del repo es el de prod y el del environment `dev` lo sobrescribe) y valida en el synth que sea `sha256:<hex>`. Generar un token: `pnpm client:key <nombre>` (token `ofk_` + 32 bytes base64url, hash `sha256:<hex>`): guarda el hash en el secret `API_KEY_HASH_<NOMBRE>` de este repo con `gh` (`pnpm client:key <nombre> dev` para el environment `dev`) y copia el token al portapapeles, sin imprimirlo; el token va solo a la app cliente. `pnpm token:generate` solo imprime ambos, para deploys locales. Para sumar una app: agregar `{ "name", "expirationDate" }` a `clients.json` y su secret; para revocar, quitarla; ambos requieren redeploy. En local, `apps/infra/lib/config/environment.ts` carga `apps/infra/.env.<ENVIRONMENT>` (gitignored, p. ej. `.env.dev` con `API_KEY_HASH_SCRAPER=sha256:...`) si existe; lo exportado en el shell o en CI tiene prioridad.
- `AWS_LAMBDA_HTTP_ENDPOINT`: dirección `host:puerto` del servidor HTTP; si falta, usa `0.0.0.0:3000`.

`.env.example` muestra una configuración local. `pnpm dev` carga `apps/backend/.env` y ejecuta `src/serve.ts` en modo watch. `pnpm build` produce `dist/index.mjs`.

## Flujo de una request

1. `src/serve.ts` envuelve el handler con `withAuth` (`src/middlewares/auth.ts`, valida el token Bearer) y configura el router por método y path. Actualmente expone `POST /offers`, `GET /offers` y `PATCH /offers`. `GET` acepta `publishedFrom` (epoch millis, inclusivo) y `analyzed` (`true`/`false`); `PATCH` recibe un array `[{id, analyzed}]` (1 a 50 items) y responde 200 si todos se actualizaron, o 207 si algún item quedó en `failed` (por ejemplo `Not Found`); el body siempre es `{updated, failed}` y la request no falla por items individuales. Ignora el query string al buscar la ruta y responde 404 JSON (`{"error":"Not Found"}`) si no encuentra coincidencia.
2. `src/controllers/Controller.ts` procesa la request, construye las entidades y escribe la respuesta en `ServerResponse`.
3. `src/services/ServiceImp.ts` implementa los casos de uso y delega persistencia al puerto `DbRepository`.
4. El repositorio seleccionado crea o consulta ofertas y devuelve el resultado al servicio.

Para agregar un endpoint: implementa la lógica de negocio en `domains/`, agrega el método al puerto `DbRepository` y a sus adaptadores si requiere persistencia, extiéndelo en `Service`/`ServiceImp` y `Controller`, y registra la ruta en `serve.ts`.

## Testing

Runner `node:test` + `tsx` (`node --import tsx --test "test/**/*.test.ts"`), sin dependencias extra. `pnpm test` en la raíz ejecuta ambos paquetes y corre en CI (`deploy.yml`) antes del build y el deploy.

- **Ubicación:** `test/` dentro de cada app, con la misma estructura que `src/` (backend) o `lib/` (infra), un `*.test.ts` por módulo. `test/tsconfig.json` extiende el del paquete e incluye el código fuente; `pnpm typecheck` lo revisa.
- **Backend:** se prueban `repository/`, `services/`, `controllers/` y `middlewares/`. Se excluyen `serve.ts`, `index.ts` y `domains/`: las entidades se validan a través del service y el controller.
- **Infra:** se prueban `LambdaWebStack`, `constructs/` (con `Template` de `aws-cdk-lib/assertions`) y `config/`. Se excluye `bin/app.ts`.
- **Sin mocks de módulos:** las dependencias (`DbRepository`, `Service`, cliente DynamoDB, `req`/`res`) se reemplazan con objetos falsos inyectados por constructor. `DynamoRepositoryImp` se prueba verificando el `input` exacto de cada `QueryCommand` / `BatchWriteCommand` enviado.
- **Tiempo:** `mock.timers.enable({ apis: ['Date'] })` fija la fecha (mes de consulta, `publishedDate`).
- **Módulos con efecto al importarse** (`middlewares/auth.ts`, `config/*`): se fija el entorno antes y se importa dinámicamente; para reevaluar el módulo se agrega un query distinto a la ruta del `import()` (`'<ruta>?<n>'`).
- **Sin AWS ni red:** los tests de infra usan un `dist/` temporal vía `INIT_CWD` y no requieren credenciales; los de `FileRepositoryImp` usan un directorio temporal.

## Reglas

- La lógica de negocio vive en las entidades de `domains/`, no en controllers ni repositorios.
- `domains/` no importa de ninguna otra capa.
- Controllers y servicios dependen de interfaces (`Service`, `DbRepository`), no de implementaciones.
