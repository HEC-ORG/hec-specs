# Monorepo pnpm + Turborepo con TypeScript estricto y ESLint/Prettier — Requisitos

> Spec `canto#1` · Issue: https://github.com/HEC-ORG/canto/issues/1

## Problema

El repo `canto` hoy solo tiene el `CLAUDE.md`: no existe ningún paquete, config de TypeScript, linter ni gestor de tareas. Antes de poder escribir backend, frontend o paquetes compartidos (fases 2 y 3), el equipo necesita un monorepo pnpm + Turborepo con TypeScript estricto y ESLint/Prettier ya funcionando, para que cualquier colaborador pueda clonar, instalar y correr `build`/`lint`/`typecheck`/`test` desde la raíz sin configurar nada a mano.

## Alcance

**Incluye:**
- Node 24 LTS fijado en el repo (`.nvmrc` y `engines` en `package.json`) y pnpm activado vía `corepack` (`packageManager` en `package.json`).
- `pnpm-workspace.yaml` con `apps/*` y `packages/*`.
- Esqueletos vacíos que compilan en `apps/api`, `apps/web`, `packages/shared-types` y `packages/chords`: cada uno con `package.json`, `tsconfig.json` propio (extiende el base) y un `src/index.ts` mínimo.
- `turbo.json` con las tareas `build`, `lint`, `typecheck` y `test`, con su grafo de dependencias entre paquetes (`^build` antes de `build`, etc.).
- `tsconfig.base.json` en la raíz con `strict: true`, `noUncheckedIndexedAccess: true` y el resto de flags estrictos; cada paquete lo extiende.
- ESLint compartido (config plana) con la regla que prohíbe `any` (`@typescript-eslint/no-explicit-any` en `error`), y Prettier compartido, ambos con scripts en la raíz (`pnpm lint`, `pnpm format`).

**No incluye (explícito):**
- Jest ni ningún test runner de producto (issue canto#2).
- CI en GitHub Actions (issue canto#2).
- Docker Compose (issue canto#3).
- Cualquier lógica de negocio, ruta, modelo de datos o componente de UI.

## Criterios de aceptación

### CA-01: Node y pnpm quedan fijados en el repo
- **Dado** un colaborador que clona el repo con `nvm` instalado
- **Cuando** corre `nvm use` en la raíz y luego `corepack enable`
- **Entonces** `nvm use` activa Node 24.x (según `.nvmrc`) y `packageManager` en `package.json` fija una versión exacta de pnpm (`pnpm@<versión>`), de modo que `corepack` instala esa misma versión sin preguntar
- **Test mínimo:** unit

### CA-02: El workspace reconoce los 4 paquetes y cada uno compila vacío
- **Dado** el `pnpm-workspace.yaml` y los 4 paquetes creados (`apps/api`, `apps/web`, `packages/shared-types`, `packages/chords`)
- **Cuando** se corre `pnpm install` y luego `pnpm -r exec -- node -e "require('./package.json').name"` (o equivalente para listar paquetes del workspace)
- **Entonces** pnpm lista exactamente los 4 paquetes por su `name` de `package.json`, y `pnpm --filter <paquete> build` corre sin error en cada uno (aunque no genere nada más que un `dist` vacío o trivial)
- **Test mínimo:** integration

### CA-03: Turborepo expone build/lint/typecheck/test en todo el workspace
- **Dado** el `turbo.json` con las 4 tareas configuradas
- **Cuando** se corre `pnpm turbo run build lint typecheck test` desde la raíz
- **Entonces** las 4 tareas terminan en éxito (código de salida 0) para los 4 paquetes, respetando el orden de dependencias (`shared-types` y `chords` antes que `api`/`web` cuando alguno dependa de ellos)
- **Test mínimo:** integration

### CA-04: El TypeScript estricto rechaza `any` y los flags estrictos están activos
- **Dado** `tsconfig.base.json` en la raíz y un paquete que lo extiende
- **Cuando** se agrega temporalmente una variable tipada como `any` en un archivo del paquete y se corre `pnpm --filter <paquete> typecheck` y `pnpm --filter <paquete> lint`
- **Entonces** `tsconfig.base.json` tiene `strict: true` y `noUncheckedIndexedAccess: true`, y el lint falla con la regla `no-explicit-any` (código de salida distinto de 0); al quitar el `any` ambos comandos vuelven a pasar
- **Test mínimo:** unit

### CA-05: ESLint y Prettier corren desde la raíz sobre todo el workspace
- **Dado** la config compartida de ESLint y Prettier y los scripts `lint`/`format` en el `package.json` raíz
- **Cuando** se corre `pnpm lint` y `pnpm format --check` desde la raíz, sobre código ya formateado y sin violaciones
- **Entonces** ambos comandos terminan en éxito (código de salida 0) para los 4 paquetes; si se desformatea un archivo a propósito, `pnpm format --check` falla
- **Test mínimo:** integration

## Reglas de negocio

No aplica: este issue es de infraestructura (scaffolding del monorepo), sin reglas de negocio del dominio de canciones/acordes.

## Preguntas abiertas

(ninguna)
