# AGENTS.md

This file provides guidance to AI agents of code and other coding agents when working with code in this repository.

## Comandos

pnpm 12.18.0 (fijado en `devEngines`) y Node >= 24. Ejecutar `pnpm run` para ver los scripts disponibles en `package.json`.

## Arquitectura

Ver [ARCHITECTURE.md](ARCHITECTURE.md).

## Convenciones

- Monorepo pnpm: `apps/backend` (servidor) y `apps/infra` (CDK). Dependencias por paquete (`pnpm --filter <pkg> add`); la raíz solo tiene Biome, TypeScript, `@types/node` y husky.
- `.npmrc` tiene `save-exact=true`: las dependencias se fijan sin `^`.
- `pnpm-workspace.yaml` (`allowBuilds`) solo permite scripts de build de `esbuild`; una dependencia nueva con postinstall necesita agregarse ahí.
- `verbatimModuleSyntax` activo: imports solo de tipos deben usar `import type`.
- Imports relativos sin extensión (resueltos por esbuild/tsx, `module: preserve`).
- Biome: comillas simples, 2 espacios, organize imports; `dist/` excluido.
- Git hooks (husky, se activan con `pnpm install` vía `prepare`): `pre-commit` corre `biome check --staged` (lee el working tree, no el index); `pre-push` corre `typecheck` y `test` solo en los paquetes cambiados desde `origin/main` y sus dependientes (`--filter "...[origin/main]"`; un cambio solo en archivos de la raíz no corre nada). El CI de la PR (`ci.yml`) corre lint, typecheck y test completos. Saltar con `--no-verify` solo en emergencia.
- Commits: Ingles con el siguiente formato `<feat|fix|chore|etc...>(<scope>):<small description>`
