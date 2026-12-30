# Monorepo pnpm + Turborepo con TypeScript estricto y ESLint/Prettier — Diseño

> Spec `canto#1`. Solo lo que esta spec cambia; lo general está en `canto/PROYECTO.md`.

## Resumen técnico

Se arma el monorepo con `pnpm-workspace.yaml` (`apps/*`, `packages/*`) y 4 paquetes vacíos: `apps/api`, `apps/web`, `packages/shared-types` y `packages/chords`, cada uno con su `package.json` y un `tsconfig.json` que extiende un `tsconfig.base.json` estricto en la raíz. Turborepo (`turbo.json`) define el grafo `build` → `lint`/`typecheck`/`test`, de modo que `packages/*` se compilan antes que `apps/*`. ESLint (config plana, `@typescript-eslint/no-explicit-any` en `error`) y Prettier se configuran una sola vez en la raíz y los paquetes heredan esa config, sin duplicarla. Node 24 LTS queda fijado con `.nvmrc` y `engines`, y pnpm se activa con `corepack` fijando una versión exacta en `packageManager`. Como Jest llega recién en canto#2, los tests de esta spec (CA-01 a CA-05) usan el test runner nativo de Node (`node:test`, con la misma API `test`/`it`) para no bloquear esta spec en la siguiente.

## Modelo de datos

Sin cambios. Este issue no toca `songs` ni `sections`.

## Contrato de API

Sin cambios. No se agrega ni modifica ningún endpoint.

## Frontend

Sin cambios de producto. No hay pantallas ni componentes: los esqueletos de `apps/web` y `apps/api` son placeholders vacíos (un `src/index.ts` que solo exporta una constante o función trivial), para que el paquete compile y Turborepo tenga algo que construir.

## Decisiones y alternativas descartadas

- **Test runner para esta spec:** se usa `node --test` (nativo desde Node 18+, estable en Node 24) en vez de instalar Jest solo para este issue. Jest llega completo en canto#2 (issue de Jest + CI); ahí se migran o se reemplazan estos tests nativos si conviene unificar el runner. Se descarta instalar Jest ya en este issue porque el propio issue #1 lo deja fuera de alcance explícitamente.
- **ESLint flat config** (`eslint.config.js`) en vez de `.eslintrc`: es el formato recomendado por ESLint 9+ y evita configuración duplicada por paquete.
- **Un solo `tsconfig.base.json`** en la raíz, extendido por cada paquete, en vez de repetir los flags estrictos: evita que un paquete nuevo se cree sin `strict`.
- Los 4 paquetes se crean ya con sus nombres finales (`@canto/api`, `@canto/web`, `@canto/shared-types`, `@canto/chords`) aunque su contenido real llegue en fases 2 y 3, para que el grafo de dependencias de Turborepo no tenga que reescribirse después.

## Riesgos

- Node 24 LTS es reciente: alguna dependencia de desarrollo (ESLint, Turborepo, ts-node si se usa) podría no tener soporte completo todavía. Mitigación: fijar versiones exactas en `package.json` y probar `pnpm install` limpio antes de dar la tarea por cerrada.
- Los tests nativos (`node --test`) de esta spec son temporales; si no se migran a Jest en canto#2, quedan dos runners de test conviviendo. Se deja anotado en `tasks.md` del issue canto#2 (recordatorio, no bloqueante para esta spec).
