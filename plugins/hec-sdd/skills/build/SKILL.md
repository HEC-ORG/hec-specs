---
name: build
description: Implementa en el repo de código una spec APROBADA de hec-specs, tarea por tarea, con checkpoint en .hec/specs/<n>.json para retomar si la sesión se corta. Usar cuando el usuario invoque /build, pida "implementar la spec", "construir el issue N", "seguir con el build" o "continuar donde quedamos" en un repo de código HEC (ej. canto). No escribe specs (/spec) ni certifica (/verify).
argument-hint: "<n>"
---

# /build — implementar una spec aprobada

```bash
HEC="node ${CLAUDE_SKILL_DIR}/../../scripts/hec.mjs"
```

Responde en español. El estado vive en disco y no en el chat: **empieza siempre leyendo el estado**, aunque creas recordarlo.

## 0. Gate

1. Debes estar en el repo de código. `<n>` = `$ARGUMENTS` (acepta `#12` o `12`).
2. `$HEC spec <proyecto> <n>`. El proyecto sale de `$HEC workspace` buscando el repo actual.
   - `aprobada: false` → detente. Explica que la spec debe estar en main de hec-specs (merge de su PR) y sugiere `/spec <proyecto>#<n>`. **Nunca construyas sin spec aprobada.**

## 1. Rama

1. Si ya estás en `feature|bugfix|hotfix/<n>-…`, sigue en ella.
2. Si la rama existe, haz checkout.
3. Si no existe, el tipo sale de las labels del issue (`gh issue view <n> --json labels,title`):

| Label | Rama | Base |
|---|---|---|
| `tipo:feature` (o ninguna) | `feature/<n>-<slug>` | `origin/dev` |
| `tipo:bug` encontrado en release | `bugfix/<n>-<slug>` | `origin/release` |
| `tipo:bug` en dev | `bugfix/<n>-<slug>` | `origin/dev` |
| urgencia en producción (`hotfix`) | `hotfix/<n>-<slug>` | `origin/main` |

El slug es el mismo de la carpeta de la spec. Si hay duda sobre la base, pregunta. Haz `git fetch` primero.

## 2. Iniciar o retomar

`$HEC build-init <n>`

- `retomado: false`: se creó `.hec/specs/<n>.json` con las tareas de `tasks.md`.
- `retomado: true`: continúa desde `pendientes`. Dile al usuario en una línea qué ya está hecho.
- `spec_cambio: true`: la spec cambió después de iniciado el build. Muestra el diff (`git -C <root> diff <spec_commit_build> <spec_commit_actual> -- <spec_dir>`) y pregunta cómo seguir antes de tocar código.
- Si el estado es `RECHAZADA` o `VERIFICADA` y hay que corregir, primero `$HEC estado <n> CONSTRUCCION --nota "<motivo>"`.

## 3. Leer solo lo necesario

- `CLAUDE.md` del repo (convenciones, estructura, contrato). Es obligatorio.
- `$HEC leer <proyecto> <n> requirements.md` y `tasks.md` siempre.
- `design.md` cuando la tarea toca datos, API o UI. `test-plan.md` cuando la tarea es de tests.
- Lee siempre la versión **aprobada** (`leer` sale de main), nunca un borrador local.

## 4. Ciclo por tarea (en orden, una a la vez)

1. Implementa **solo** lo que dice la tarea y sus CA. Sigue CLAUDE.md: TS estricto, sin `any`, sin lógica de negocio en rutas ni repositorios, enums en vez de strings mágicos.
2. Tests:
   - Si la tarea es de tests, cada test lleva el ID en el nombre: `it("CA-01: …")`.
   - Si es de lógica, corre los tests relacionados.
   - Corre `lint` y `typecheck` del paquete tocado.
3. `$HEC tarea <n> <Txx>`.
4. Commit con Conventional Commits, incluyendo `.hec/specs/<n>.json`:
   `git add -A && git commit -m "<tipo>(<alcance>): <descripción en imperativo> (#<n>)"`
5. Una línea al usuario: `T03 ✓ …  (3/7)`.

**Si la spec no alcanza** (contradicción, caso no cubierto, dato que falta), **detente**. No inventes. Explica el hueco y propone `/spec <proyecto>#<n> refinar`. Una decisión menor de implementación que no cambia comportamiento observable sí la tomas tú; anótala en el mensaje del commit.

## 5. Cierre

1. Cuando `todas_hechas: true`: corre la suite completa (`pnpm test`, `pnpm lint`, `pnpm typecheck`) y corrige lo que falle.
2. `$HEC estado <n> LISTA_PARA_VERIFICAR`, y después commit `chore(specs): build de #<n> listo para verificar`.
3. Sugiere `/verify <n>`. **No hagas push ni abras el PR** sin un sí explícito. Normalmente eso ocurre después de `/verify`.

## Prohibido

- Editar `.hec/specs/*.json` a mano.
- Marcar una tarea sin haberla hecho.
- Saltarse tareas o cambiar su orden sin decírselo al usuario.
- Modificar specs en hec-specs. Eso se hace con `/spec … refinar`.
