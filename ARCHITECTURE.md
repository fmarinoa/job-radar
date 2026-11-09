# Arquitectura

Servidor HTTP con `node:http` puro (sin framework, sin dependencias runtime) que escucha en el puerto **3000**. No exporta un handler de Lambda; el artefacto es `dist/index.mjs`, un único archivo autocontenido.

## DDD

El repo sigue Domain-Driven Design (DDD): el dominio es el centro y las demás capas dependen de él, nunca al revés.

| Capa           | Carpeta                            | Rol                                                                                                                                        |
| -------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain         | `src/domains/`                     | Entidades (`Offer`, `Employer`, `Recruiter`, `OfferFilter`) con reglas de negocio y validación (zod). Sin dependencias de infraestructura. |
| Application    | `src/services/`                    | Casos de uso. `Service` es la interfaz; `ServiceImp` orquesta dominio y repositorio.                                                       |
| Infrastructure | `src/repository/`                  | Persistencia. `DBRepository` es el puerto (interfaz); `DynamoRepositoryImp` el adaptador DynamoDB.                                       |
| Interface      | `src/controllers/`, `src/serve.ts` | Entrada HTTP: parsea la request, construye entidades de dominio y delega al servicio.                                                      |

Reglas:

- La lógica de negocio vive en las entidades de `domains/`, no en controllers ni repositorios.
- `domains/` no importa de ninguna otra capa.
- Controllers y services dependen de interfaces (`Service`, `DBRepository`), no de implementaciones.

## Flujo de una request

1. `src/serve.ts`: router manual por `req.url` + `req.method` (match exacto del path; el query string se ignora en el match). Ruta no encontrada -> 404 `text/plain`.
2. `src/controllers/`: `Controller` recibe dependencias por constructor (`ControllerProps`) y escribe la respuesta en `ServerResponse`.
3. `src/services/`: `Service` es la interfaz; `ServiceImp` la implementación.
4. `src/repository/`: `DBRepository` es la interfaz; `DynamoRepositoryImp` la implementación.

Cada carpeta tiene un `index.ts` que actúa como composition root y exporta una instancia singleton (`dbRepository`, `service`, `controller`). Para un endpoint nuevo: lógica en la entidad de `domains/`, método en `DBRepository` + `DynamoRepositoryImp` si persiste, método en `Service` + `ServiceImp`, método en `Controller`, ruta en `serve.ts`.
