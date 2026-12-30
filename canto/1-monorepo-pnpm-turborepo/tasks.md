# Monorepo pnpm + Turborepo con TypeScript estricto y ESLint/Prettier — Tareas

> Spec `canto#1`. Formato obligatorio (lo lee el script de /build):
> `- [ ] T01 [área:backend] Descripción en imperativo (CA-01, CA-02)`
> Opcional en proyectos con varios repos: `[repo:<nombre>]`.
> Orden = orden de ejecución. Una tarea ≈ un commit. Incluye la tarea de tests de cada CA.

- [ ] T01 [área:infra] Fijar Node 24 LTS (`.nvmrc`) y pnpm vía corepack (`packageManager` en `package.json` raíz) (CA-01)
- [ ] T02 [área:infra] Crear `pnpm-workspace.yaml` y el `package.json` raíz con scripts (`build`, `lint`, `typecheck`, `test`, `format`) (CA-02)
- [ ] T03 [área:infra] Crear los esqueletos de `apps/api`, `apps/web`, `packages/shared-types` y `packages/chords` (`package.json`, `src/index.ts` mínimo) (CA-02)
- [ ] T04 [área:infra] Crear `tsconfig.base.json` estricto en la raíz y que cada paquete lo extienda en su propio `tsconfig.json` (CA-04)
- [ ] T05 [área:infra] Configurar `turbo.json` con las tareas `build`/`lint`/`typecheck`/`test` y el grafo de dependencias entre paquetes (CA-03)
- [ ] T06 [área:infra] Configurar ESLint compartido (flat config) con `@typescript-eslint/no-explicit-any` en `error` (CA-04, CA-05)
- [ ] T07 [área:infra] Configurar Prettier compartido y los scripts `lint`/`format` en la raíz (CA-05)
- [ ] T08 [área:infra] Tests de CA-01: `.nvmrc` y `packageManager` fijan Node 24 y una versión exacta de pnpm (CA-01)
- [ ] T09 [área:infra] Tests de CA-02: `pnpm install` reconoce los 4 paquetes y cada uno compila vacío (CA-02)
- [ ] T10 [área:infra] Tests de CA-03: `turbo run build lint typecheck test` termina en éxito en todo el workspace (CA-03)
- [ ] T11 [área:infra] Tests de CA-04: `tsconfig.base.json` tiene los flags estrictos y el lint rechaza `any` (CA-04)
- [ ] T12 [área:infra] Tests de CA-05: `pnpm lint` y `pnpm format --check` pasan desde la raíz y fallan ante código mal formateado (CA-05)
