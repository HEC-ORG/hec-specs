# Monorepo pnpm + Turborepo con TypeScript estricto y ESLint/Prettier — Plan de pruebas

> Spec `canto#1`. /verify exige al menos un test por CA cuyo nombre contenga el ID.
>
> Nota: Jest llega en canto#2. Estos tests usan el runner nativo de Node (`node --test`), que soporta la misma API `test`/`it` usada por el resto del proyecto.

| CA | Nivel | Dónde (archivo de test) | Datos / precondiciones |
|---|---|---|---|
| CA-01 | unit | `scripts/__tests__/node-pnpm-pin.test.ts` | Lee `.nvmrc` y el campo `packageManager` de `package.json` raíz; sin precondiciones externas |
| CA-02 | integration | `scripts/__tests__/workspace-packages.test.ts` | Corre `pnpm install` y `pnpm --filter <paquete> build` como subproceso sobre el propio repo (requiere pnpm instalado) |
| CA-03 | integration | `scripts/__tests__/turbo-pipeline.test.ts` | Corre `pnpm turbo run build lint typecheck test` como subproceso; requiere `pnpm install` previo |
| CA-04 | unit | `scripts/__tests__/tsconfig-strict.test.ts` | Lee `tsconfig.base.json`; además agrega y luego quita un archivo fixture con `any` en un paquete temporal para probar que falla y luego pasa |
| CA-05 | integration | `scripts/__tests__/lint-format.test.ts` | Corre `pnpm lint` y `pnpm format --check` como subproceso sobre el repo ya formateado, y sobre una copia con un archivo desformateado a propósito |

## Cómo se corre

```bash
node --test scripts/__tests__   # CA-01 a CA-05 (node:test, hasta que Jest llegue en canto#2)
```

## Verificación manual (si aplica)

No aplica: todos los CA de esta spec se verifican con los tests automatizados de arriba.
