# Arquitectura

Monorepo pnpm (`pnpm-workspace.yaml` → `apps/*` y `packages/*`):

| Paquete                | Carpeta               | Rol                                                                                                           |
| ---------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `@job-radar/backend`   | `apps/backend/`       | Servidor HTTP; `pnpm build:backend` genera `apps/backend/dist/`.                                              |
| `@job-radar/infra`     | `apps/infra/`         | App AWS CDK; empaqueta `apps/backend/dist/` como el código.                                                   |
| `@job-radar/analyzer`  | `apps/analyzer/`      | Lambda que analiza ofertas con Bedrock; `pnpm build:analyzer` genera `apps/analyzer/dist/`.                   |
| `@job-radar/mailer`    | `apps/mailer/`        | Lambda que envía por SES un digest de las ofertas analizadas; `pnpm build:mailer` genera `apps/mailer/dist/`. |
| `@job-radar/contracts` | `packages/contracts/` | Schemas zod y tipos compartidos por backend, analyzer y mailer; sin build (ver [Contratos](#contratos)).      |

La raíz comparte las herramientas comunes: Biome, TypeScript, `@types/node` y husky (git hooks `.husky/`). Todos los paquetes extienden `tsconfig.base.json`, y los scripts de la raíz delegan con `pnpm --filter`. Las rutas `src/` y `data/` son relativas a `apps/backend/`; el del backend en `apps/backend/dist/`; el del analyzer en `apps/analyzer/dist/`.

Servidor HTTP con `node:http` y router manual, sin framework. La aplicación se compila como un bundle ESM para Node.js 24 en `apps/backend/dist/index.mjs`; `src/serve.ts` es el punto de entrada y no exporta un handler de Lambda.

## Capas

El repo sigue Domain-Driven Design (DDD): el dominio es el centro y las demás capas dependen de él, nunca al revés.

| Capa           | Carpeta                            | Rol                                                                                                                                                         |
| -------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain         | `src/domains/`                     | Entidades (`Offer`, `OfferAnalyzed`, `Employer`, `Recruiter`, `OfferFilter`) con reglas de negocio y validación (zod). Sin dependencias de infraestructura. |
| Application    | `src/services/`                    | Casos de uso. `Service` es la interfaz; `ServiceImp` orquesta dominio y repositorio.                                                                        |
| Infrastructure | `src/repository/`                  | `DbRepository` es el puerto; sus adaptadores gestionan DynamoDB y JSONL.                                                                                    |
| Interface      | `src/controllers/`, `src/serve.ts` | Entrada HTTP: parsea la request, construye entidades de dominio y delega al servicio.                                                                       |

Cada capa de composición (`src/repository/`, `src/services/` y `src/controllers/`) exporta una instancia singleton desde su `index.ts`. Los controllers y servicios dependen de interfaces, no de implementaciones concretas de las capas inferiores.

## Persistencia

`PROVIDER_DB` selecciona el repositorio en `src/repository/DbRepositoryFactory.ts`:

- `file`: `FileRepositoryImp` guarda ofertas como JSON Lines en `data/filesystem/<OFFERS_TABLE_NAME>.jsonl`, relativo al directorio de trabajo (`apps/backend/` con `pnpm dev`). Crea el directorio si hace falta y serializa las operaciones de lectura/escritura dentro del proceso. Al consultar, ordena por fecha de publicación descendente y usa un token opaco base64url para paginar.
- `dynamo`: `DynamoRepositoryImp` usa AWS SDK v3 con la configuración por defecto del SDK (credenciales y región del entorno) y la tabla indicada por `OFFERS_TABLE_NAME`. El cliente omite valores `undefined` al serializar. No hay DynamoDB simulado: en local apunta a la tabla real de la cuenta configurada.

Ambos adaptadores comparten `marshalOffer` y `unmarshalOffer`: al guardar, el `id` es el SHA-256 del `link` (misma oferta, mismo id) y se genera `creationDate`; al leer se reconstruye la entidad `Offer`. `createOffers` es idempotente por link: Dynamo hace un `PutCommand` por oferta con `attribute_not_exists(id)` (`BatchWrite` no acepta condiciones) y el adaptador file descarta los ids ya guardados; ambos devuelven solo las creadas, así que reenviar una oferta no la duplica ni le resetea `analyzed`. Las filas anteriores a este cambio tienen UUID aleatorio y no se detectan como duplicadas. Las ofertas se crean con `analyzed=false`; un atributo ausente cuenta como `false`. Cada update fija `updateDate` (epoch millis); las ofertas recién creadas no lo tienen.

## Infraestructura

`apps/infra/` es una aplicación AWS CDK. `bin/app.ts` importa `lib/config/` (`environment.ts` valida `ENVIRONMENT`, `dev` o `prod`, obligatoria; `clients.ts` valida las apps cliente) y crea `OffersApiStack` (`lib/OffersApiStack.ts`) con id `LambdaWebStackDev` / `LambdaWebStackProd` (el id se conserva por los stacks ya desplegados). El stack solo compone los constructs de `lib/constructs/`, uno por archivo:

- `dynamodb/OffersTable.ts`: tabla `OffersDev` / `OffersProd`, clave primaria `id`, GSI `publishedMonthIndex` sobre `publishedMonth` y `publishedDate`, `PAY_PER_REQUEST` y `RemovalPolicy.RETAIN`.
- `logs/WebFunctionLogGroup.ts`: log group `/aws/lambda/web/<función>`, retención de 1 mes y `RemovalPolicy.DESTROY`.
- `lambda/OffersWebFunction.ts`: Lambda Web Function `OffersLambdaDev` / `OffersLambdaProd`, Node.js 24, con el código de `apps/backend/dist/`, `PROVIDER_DB=dynamo` y permisos de lectura/escritura sobre la tabla. El endpoint se llama como el ambiente (`dev` o `prod`).

La salida `WebFunctionEndpoint` expone la URL pública. Para ver logs: `aws logs tail /aws/lambda/web/OffersLambdaDev --follow`. `pnpm deploy:lambda` (`scripts/deploy.sh dev`, local) y GitHub Actions compilan el backend, analyzer y mailer, y ejecutan `cdk deploy --all` dentro de `apps/infra/`. En CI, un push a `main` corre `.github/workflows/deploy.yml`, que llama a `deploy-env.yml` por environment de GitHub: `dev` automático y luego `prod` con aprobación manual.

`lib/OffersAnalysisStack.ts` (`OffersAnalysisStackDev` / `OffersAnalysisStackProd`) compone el flujo de análisis con constructs en `lib/constructs/`: tabla `OfferAnalysis<env>` (`dynamodb/OfferAnalysisTable.ts`, PK `offerId` y SK `id`, uuid por análisis, así una oferta puede tener varios análisis); `AnalyzerFunction` (`lambda/AnalyzerFunction.ts`, Claude Haiku 4.5 vía el perfil `us.*`, con `bedrock:InvokeModel` sobre el perfil y los foundation models de us-east-1, us-east-2 y us-west-2); `MailerFunction` (`lambda/MailerFunction.ts`, sin acceso a la tabla: usa solo el evento); regla de EventBridge `OffersAnalyzed` → mailer (`events/AnalysisRule.ts`); el mailer referencia por nombre las identidades SES de `OffersMailStack`; alarmas de `Errors` por Lambda con SNS por email (`alarms/ErrorsAlarms.ts`). `OFFERS_API_URL` sale de `OffersApiStack.endpointUrl`, así que CDK despliega `LambdaWebStack<env>` primero.

`lib/OffersMailStack.ts` (`OffersMailStack`, sin sufijo) crea las identidades SES del dominio `mail.francomarino.dev` (DKIM Easy 2048) y del destinatario `ALERT_EMAIL` (`ses/MailIdentities.ts`). Una identidad SES es única por cuenta y región, y dev y prod comparten ambas, así que este stack es uno solo para los dos entornos: `cdk deploy --all` de cualquiera lo incluye y `OffersAnalysisStack<env>` depende de él. Por eso `ALERT_EMAIL` debe ser igual en dev y prod; si difiere, cada deploy reemplaza la identidad del destinatario.

Pasos manuales antes del primer deploy:

1. SSM: `pnpm client:key analyzer <env> --ssm` (`<env>` obligatorio: `dev` o `prod`) genera token y hash, guarda el hash en el secret `API_KEY_HASH_ANALYZER` de ese environment y crea o sobrescribe el SecureString `/offers-api/<env>/analyzer-token` con el token, sin copiarlo al portapapeles. El script lo hace porque CloudFormation no puede crear parámetros SecureString; el stack solo lee el parámetro.
2. Cloudflare (DNS only): crear los 3 CNAME DKIM con las salidas `dkimDnsTokenName1..3` / `dkimDnsTokenValue1..3` de `OffersMailStack`, en Cloudflare → DNS → Records con proxy desactivado (no en Email Routing, que es solo para recibir). Una sola vez para ambos entornos.
3. SES: verificar el email de `ALERT_EMAIL` (la cuenta está en sandbox, el destinatario debe estar verificado).
4. GitHub: variable `ALERT_EMAIL`, con el mismo valor en los environments `dev` y `prod`. En local no se lee ningún `.env`: `ALERT_EMAIL` y `API_KEY_HASH_<CLIENTE>` (uno por cliente de `clients.json`) deben estar exportadas en el shell antes del synth o deploy.

El rol OIDC de CI (`offers-api-github-actions`, ARN en el secret `AWS_ROLE_ARN`) está en `lib/GithubDeployStack.ts`, una app CDK aparte (`bin/github.ts`) que se despliega a mano: `pnpm --filter @job-radar/infra exec cdk deploy -a "tsx bin/github.ts"`. Solo lo asumen jobs de los environments `dev` y `prod`.

## Configuración y ejecución

Las variables de entorno del backend están declaradas en `src/env.d.ts`:

- `PROVIDER_DB`: `file` o `dynamo`.
- `OFFERS_TABLE_NAME`: nombre de la tabla y base para el archivo JSONL local.
- `API_CLIENTS` (runtime del backend): JSON `[{"name":"<app>","hash":"sha256:<hex del token>","expirationDate":<epoch millis>}]`, una entrada por aplicación. `serve.ts` responde 401 JSON a toda request sin un Bearer que coincida (compara con `timingSafeEqual`), registra `client='<app>'` en cada request y, si la variable falta, todo da 401. En CDK no se escribe a mano: `apps/infra/lib/config/clients.ts` arma el JSON desde la lista `apps/infra/lib/config/clients.json` (con `expirationDate` ISO 8601, que CDK convierte a epoch millis para el backend; si ya venció el synth y el deploy lo registran con `[WARN]` pero lo mantienen, y el backend responde 401 y loguea `token expired` al vencer) leyendo `API_KEY_HASH_<NOMBRE>` por app (hoy `API_KEY_HASH_SCRAPER`, secret de GitHub del mismo nombre: el del repo es el de prod y el del environment `dev` lo sobrescribe) y valida en el synth que sea `sha256:<hex>`. Generar un token: `pnpm client:key <nombre>` (token `ofk_` + 32 bytes base64url, hash `sha256:<hex>`): guarda el hash en el secret `API_KEY_HASH_<NOMBRE>` de este repo con `gh` (`pnpm client:key <nombre> dev` para el environment `dev`) y copia el token al portapapeles, sin imprimirlo (con `--ssm` no lo copia: lo guarda en SSM, ver [Infraestructura](#infraestructura)); el token va solo a la app cliente. `pnpm token:generate` solo imprime ambos, para deploys locales. Para sumar una app: agregar `{ "name", "expirationDate" }` a `clients.json` y su secret; para revocar, quitarla; ambos requieren redeploy. En local, `apps/infra/lib/config/environment.ts` carga `apps/infra/.env.<ENVIRONMENT>` (gitignored, p. ej. `.env.dev` con `API_KEY_HASH_SCRAPER=sha256:...`) si existe; lo exportado en el shell o en CI tiene prioridad.
- `AWS_LAMBDA_HTTP_ENDPOINT`: dirección `host:puerto` del servidor HTTP; si falta, usa `0.0.0.0:3000`.

`.env.example` muestra una configuración local. `pnpm dev` carga `apps/backend/.env` y ejecuta `src/serve.ts` en modo watch. `pnpm build:backend` produce `apps/backend/dist/index.mjs`. Cada bundle (backend, analyzer y mailer) sale con `index.mjs.map` (`sourcemap: true`, sin `sourcesContent`), y cada Lambda corre con `NODE_OPTIONS=--enable-source-maps`, así que los stack traces en CloudWatch muestran `src/<archivo>.ts:<línea>`. Los nombres de clases siguen minificados en el stack (`OU.publish`); el archivo y la línea bastan para ubicar el error. `pnpm build:all` genera los tres bundles (backend, analyzer y mailer) de una vez; es el que usan `infra:*`, `deploy.sh` y el workflow de deploy.

## Contratos

`packages/contracts/` (`@job-radar/contracts`) define una sola vez los schemas zod y sus tipos (`z.infer`) que comparten backend, analyzer y mailer: forma de una oferta de `GET /offers`, forma del análisis guardado en DynamoDB, evento `OffersAnalyzed` (`source` y `detail-type` como constantes; `detail` es `{ matches: schemaAnalyzedOffer[] }`, con `schemaAnalyzedOffer` = `{ analysis, offer }`) y payloads de `PATCH /offers`. Exporta `schemaX` y el tipo `X` con el mismo nombre base.

No tiene paso de build: `exports` apunta a `src/index.ts` y esbuild lo incluye como código fuente en cada bundle de la Lambda. El backend usa contracts para los schemas y tipos puros (oferta, página, `PATCH /offers`); las entidades con lógica (`Offer`, `OfferFilter`, `OfferAnalyzed`) siguen en `src/domains/` y construyen sobre esos schemas.

## Analyzer

`apps/analyzer/` es una Lambda (Node 24, ESM, handler `handler` en `src/handler.ts`) que el scraper dispara una vez por corrida con invocación asíncrona; el evento se ignora. Trae las ofertas con `analyzed=false`, las evalúa con Bedrock Converse contra `src/assets/profile.md` y guarda las que superan el umbral. La salida se fuerza con tool use (`report_analysis`) y se valida con zod.

Capas (las dependencias solo apuntan hacia adentro; solo `handler.ts` conoce todo):

- `domain/`: `Match` (sobre los tipos de `@job-radar/contracts`). Sin dependencias.
- `application/`: `AnalyzeOffers` (el run) y `ports.ts` (interfaces `OffersSource`, `OfferAnalyzer`, `MatchStore`, `EventPublisher`).
- `infrastructure/`: un adaptador por port (`OffersApiClient`, `BedrockAnalyzer`, `DynamoMatchStore`, `EventBridgePublisher`) y `SsmTokenProvider`, que cachea el token entre invocaciones calientes.
- `config.ts`: `loadConfig()` valida el entorno con zod al invocar (no al importar).

Variables de entorno:

- `OFFERS_API_URL` (obligatoria): base del API, sin `/offers`.
- `API_TOKEN_PARAM` (obligatoria): nombre del parámetro de SSM Parameter Store con el Bearer del API (se descifra con `WithDecryption`).
- `OFFER_ANALYSIS_TABLE` (obligatoria): tabla DynamoDB donde se guardan los matches.
- `MODEL_ID`: modelo de Bedrock; por defecto `us.anthropic.claude-haiku-4-5-20251001-v1:0`.
- `MATCH_THRESHOLD`: score mínimo para considerar match; por defecto `70`.
- `LOOKBACK_DAYS`: días hacia atrás; por defecto `7`. `publishedFrom` es el inicio de ese día en `America/Lima`.

Si falta una obligatoria, el error nombra la variable. Los errores son el catálogo de `@fmarinoa/error-catalog` (`src/errors.ts`, mismo paquete que el backend): `statusCode` es semántico, no HTTP; la info variable va en `detail` y `handler.ts` loguea cada `CatalogError` con `String(error)` (una línea de JSON) antes de relanzarlo.

Flujo, en este orden:

1. `GET /offers?analyzed=false&publishedFrom=<epoch ms>&limit=50`, siguiendo `nextToken` hasta que no venga.
2. Analiza con 5 ofertas en paralelo (`Promise.allSettled` por batch) y loguea por oferta una línea de JSON `{"message":"offer analyzed",offerId,title,score,verdict,hardFilterViolated}` (consultable con Logs Insights) para calibrar el umbral y el perfil. El cliente de Bedrock usa `retryMode: 'adaptive'` con `maxAttempts: 6`: ante un 429 baja su propio ritmo en vez de fallar enseguida. Hay dos tipos de error:
   - **Permanente** (`InvalidAnalysisError`): la salida del modelo no cumple el schema. Se loguea, cuenta como `skipped` y la oferta **sí se marca** como analizada. Un reintento daría el mismo resultado, así que no se reintenta nunca.
   - **Transitorio** (Bedrock caído, throttling, etc.): se loguea, cuenta como `failed` y **no se marca**. La corrida lanza al final.
3. Guarda los matches (score >= umbral) en DynamoDB (PK `offerId`, SK `id` uuid) con `BatchWriteCommand` (chunks de 25).
4. Publica un evento `OffersAnalyzed` en EventBridge cuyo `detail` es `{ matches: [{ analysis, offer }] }`: un snapshot del análisis y la oferta completa (no solo ids) por cada match. EventBridge exige que `detail` sea un objeto JSON; un array lo rechaza con `MalformedDetail`. Si alguna entrada falla, `EventPublishError` incluye su `ErrorCode` y `ErrorMessage`. Solo si hay matches.
5. `PATCH /offers` con `analyzed: true` para las ofertas analizadas (matches y no matches) y las `skipped`.
6. Si hubo fallas transitorias o el PATCH reportó ids en `failed`, la Lambda lanza error y dispara la alarma de `Errors` de CloudWatch (`alarms/ErrorsAlarms.ts`: 1 error o más en 5 minutos avisa por SNS a `ALERT_EMAIL`). Esas ofertas siguen con `analyzed=false` y la siguiente corrida las reintenta.

Es **at-least-once**: una oferta transitoria solo se marca después de guardar su match y publicar el evento. Si algo falla antes del PATCH, la siguiente corrida la analiza de nuevo, así que un match puede guardarse o publicarse dos veces, pero nunca se pierde. Como la SK `id` es un uuid, un reintento guarda otra fila para la misma oferta (PK `offerId`); no hay deduplicación en la tabla. Los consumidores del evento deben ser idempotentes por `offer.id`. El evento es autocontenido: los consumidores no consultan la base. Ojo con el límite de 256 KB por entrada de EventBridge, que acota el tamaño del array.

## Mailer

`apps/mailer/` es una Lambda (Node 24, ESM, handler `handler` en `src/handler.ts`) disparada por una regla de EventBridge con el evento `OffersAnalyzed` del analyzer. Arma el digest directo de `detail.matches` (array de `{ analysis, offer }`), sin leer DynamoDB: ordena por score descendente, renderiza HTML y texto plano, y lo envía con SES v2 desde `MAIL_FROM` a `MAIL_TO`.

Capas: `application/` (`SendDigest`, `renderDigest`, `parseEvent` y `ports.ts`) e `infrastructure/` (`SesMailer`). Los schemas vienen de `@job-radar/contracts`: `parseEvent` valida con `schemaOffersAnalyzedEvent`. `config.ts` valida las variables al invocar.

Todo el texto viene de scraping: el HTML escapa cada valor y el link solo es `href` si es `http:` o `https:`. Es **at-least-once**: si SES falla después de aceptar el envío, un reintento puede mandar el digest dos veces.

## Flujo de una request

1. `src/serve.ts` envuelve el handler con `withAuth` (`src/middlewares/auth.ts`, valida el token Bearer) y configura el router por método y path. Actualmente expone `POST /offers`, `GET /offers` y `PATCH /offers`. `POST` responde 201 con los ids de las ofertas creadas y omite las que ya existían; `GET` acepta `publishedFrom` (epoch millis, inclusivo) y `analyzed` (`true`/`false`); `PATCH` recibe un array `[{id, analyzed}]` (1 a 50 items) y responde 200 si todos se actualizaron, o 207 si algún item quedó en `failed` (por ejemplo `Not Found`); el body siempre es `{updated, failed}` y la request no falla por items individuales. Ignora el query string al buscar la ruta y responde 404 JSON (`{"error":"Not Found"}`) si no encuentra coincidencia.
2. `src/controllers/Controller.ts` procesa la request, construye las entidades y escribe la respuesta en `ServerResponse`.
3. `src/services/ServiceImp.ts` implementa los casos de uso y delega persistencia al puerto `DbRepository`.
4. El repositorio seleccionado crea o consulta ofertas y devuelve el resultado al servicio.

Para agregar un endpoint: implementa la lógica de negocio en `domains/`, agrega el método al puerto `DbRepository` y a sus adaptadores si requiere persistencia, extiéndelo en `Service`/`ServiceImp` y `Controller`, y registra la ruta en `serve.ts`.

## Testing

Runner `node:test` + `tsx` (`node --import tsx --test "test/**/*.test.ts"`), sin dependencias extra. `pnpm test` en la raíz ejecuta todos los paquetes y corre en CI: en cada PR a `main` (`ci.yml`, junto con `biome ci` y `pnpm typecheck`) y en `deploy.yml` antes del build y el deploy.

- **Ubicación:** `test/` dentro de cada app, con la misma estructura que `src/` (backend) o `lib/` (infra), un `*.test.ts` por módulo. `test/tsconfig.json` extiende el del paquete e incluye el código fuente; `pnpm typecheck` lo revisa.
- **Backend:** se prueban `repository/`, `services/`, `controllers/` y `middlewares/`. Se excluyen `serve.ts`, `index.ts` y `domains/`: las entidades se validan a través del service y el controller.
- **Infra:** se prueban `OffersApiStack`, `OffersAnalysisStack`, `constructs/` (con `Template` de `aws-cdk-lib/assertions`) y `config/`. Se excluyen `bin/app.ts` y `OffersMailStack`, que solo envuelve `MailIdentities` (probado aparte).
- **Analyzer:** se prueban `application/` y `infrastructure/` con fakes inyectados (`fetch`, cliente de Bedrock, `send` de DynamoDB, EventBridge y SSM, `sleep`), y `config.ts`. No se prueba `handler.ts`: importa `assets/profile.md` y tsx no puede cargar ese tipo de archivo; `tsc` lo cubre igual gracias a `src/assets/md.d.ts`.
- **Sin mocks de módulos:** las dependencias (`DbRepository`, `Service`, cliente DynamoDB, `req`/`res`) se reemplazan con objetos falsos inyectados por constructor. `DynamoRepositoryImp` se prueba verificando el `input` exacto de cada `QueryCommand` / `PutCommand` enviado.
- **Tiempo:** `mock.timers.enable({ apis: ['Date'] })` fija la fecha (mes de consulta, `publishedDate`).
- **Módulos con efecto al importarse** (`middlewares/auth.ts`, `config/*`): se fija el entorno antes y se importa dinámicamente; para reevaluar el módulo se agrega un query distinto a la ruta del `import()` (`'<ruta>?<n>'`).
- **Sin AWS ni red:** los tests de infra usan `dist/` temporales en `apps/*/dist/` vía `INIT_CWD` y no requieren credenciales; los de `FileRepositoryImp` usan un directorio temporal.

## Reglas

- La lógica de negocio vive en las entidades de `domains/`, no en controllers ni repositorios.
- Los logs son siempre una línea de texto: `console.*` recibe strings (`String(error)` para errores del catálogo, `JSON.stringify` para datos), nunca objetos, que CloudWatch muestra en varias líneas.
- `domains/` no importa de ninguna otra capa del backend; solo de `@job-radar/contracts` y `@job-radar/utils`.
- Schemas y tipos sin lógica van en `@job-radar/contracts`; lo que tiene reglas de negocio va en `domains/`.
- Controllers y servicios dependen de interfaces (`Service`, `DbRepository`), no de implementaciones.
