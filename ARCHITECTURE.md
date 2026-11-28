# Arquitectura

Servidor HTTP con `node:http` y router manual, sin framework. La aplicación se compila como un bundle ESM para Node.js 24 en `dist/index.mjs`; `src/serve.ts` es el punto de entrada y no exporta un handler de Lambda.

## Capas

El repo sigue Domain-Driven Design (DDD): el dominio es el centro y las demás capas dependen de él, nunca al revés.

| Capa           | Carpeta                            | Rol                                                                                                                                        |
| -------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain         | `src/domains/`                     | Entidades (`Offer`, `Employer`, `Recruiter`, `OfferFilter`) con reglas de negocio y validación (zod). Sin dependencias de infraestructura. |
| Application    | `src/services/`                    | Casos de uso. `Service` es la interfaz; `ServiceImp` orquesta dominio y repositorio.                                                       |
| Infrastructure | `src/repository/`                  | `DbRepository` es el puerto; `DynamoRepositoryImp` y `FileRepositoryImp` son adaptadores DynamoDB y JSONL. `DbRepositoryFactory` elige el adaptador. |
| Interface      | `src/controllers/`, `src/serve.ts` | Entrada HTTP: parsea la request, construye entidades de dominio y delega al servicio.                                                      |

Cada capa de composición (`src/repository/`, `src/services/` y `src/controllers/`) exporta una instancia singleton desde su `index.ts`. Los controllers y servicios dependen de interfaces, no de implementaciones concretas de las capas inferiores.

## Persistencia

`PROVIDER_DB` selecciona el repositorio:

- `file`: `FileRepositoryImp` guarda ofertas como JSON Lines en `data/filesystem/<OFFERS_TABLE_NAME>.jsonl`. Crea el directorio si hace falta y serializa las operaciones de lectura/escritura dentro del proceso. Al consultar, ordena por fecha de publicación descendente y usa un token opaco base64url para paginar.
- `dynamo`: `DynamoRepositoryImp` usa AWS SDK v3 y la tabla indicada por `OFFERS_TABLE_NAME`. El factory configura el cliente para omitir valores `undefined` al serializar.

Ambos adaptadores comparten `marshalOffer` y `unmarshalOffer`: al guardar se genera un UUID y `creationDate`; al leer se reconstruye la entidad `Offer`.

Para desarrollo local con DynamoDB, `START_DYNALITE=true` inicia Dynalite antes de que el servidor HTTP acepte conexiones. Dynalite escucha en `localhost:4567`, guarda sus datos en `data/dynalite/<OFFERS_TABLE_NAME>` y el cliente apunta a ese endpoint con credenciales locales ficticias. La opción solo se activa cuando `PROVIDER_DB=dynamo`.

## Configuración y ejecución

Las variables de entorno están declaradas en `src/env.d.ts`:

- `PROVIDER_DB`: `file` o `dynamo`.
- `OFFERS_TABLE_NAME`: nombre lógico de la tabla y base para las rutas de persistencia local.
- `AWS_LAMBDA_HTTP_ENDPOINT`: dirección `host:puerto` del servidor HTTP; si falta, usa `0.0.0.0:3000`.
- `START_DYNALITE`: `true` para iniciar Dynalite con el proveedor `dynamo`.

`.env.example` muestra una configuración local con DynamoDB simulado. `pnpm dev` carga `.env` y ejecuta `src/serve.ts` en modo watch. `pnpm build` produce `dist/index.mjs`.

## Flujo de una request

1. `src/serve.ts` inicia Dynalite si está habilitado y configura el router por método y path. Actualmente expone `POST /offers` y `GET /offers`; ignora el query string al buscar la ruta y responde 404 `text/plain` si no encuentra coincidencia.
2. `src/controllers/Controller.ts` procesa la request, construye las entidades y escribe la respuesta en `ServerResponse`.
3. `src/services/ServiceImp.ts` implementa los casos de uso y delega persistencia al puerto `DbRepository`.
4. El repositorio seleccionado crea o consulta ofertas y devuelve el resultado al servicio.

Para agregar un endpoint: implementa la lógica de negocio en `domains/`, agrega el método al puerto `DbRepository` y a sus adaptadores si requiere persistencia, extiéndelo en `Service`/`ServiceImp` y `Controller`, y registra la ruta en `serve.ts`.

## Reglas

- La lógica de negocio vive en las entidades de `domains/`, no en controllers ni repositorios.
- `domains/` no importa de ninguna otra capa.
- Controllers y servicios dependen de interfaces (`Service`, `DbRepository`), no de implementaciones.
