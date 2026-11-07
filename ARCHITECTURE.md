# Arquitectura

Servidor HTTP con `node:http` puro (sin framework, sin dependencias runtime) que escucha en el puerto **3000**. No exporta un handler de Lambda; el artefacto es `dist/index.mjs`, un único archivo autocontenido.

Flujo de una request:

1. `src/serve.ts`: router manual por `req.url` + `req.method` (match exacto de string; query strings no se separan). Ruta no encontrada -> 404 `text/plain`.
2. `src/controllers/`: `Controller` recibe dependencias por constructor (`ControllerProps`) y escribe la respuesta en `ServerResponse`.
3. `src/services/`: `Service` es la interfaz; `ServiceImp` la implementación.

Cada carpeta tiene un `index.ts` que actúa como composition root y exporta una instancia singleton (`service`, `controller`). Para un endpoint nuevo: método en `Service` + `ServiceImp`, método en `Controller`, rama en el handler de `serve.ts`.
