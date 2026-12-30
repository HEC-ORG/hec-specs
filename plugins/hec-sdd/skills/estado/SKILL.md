---
name: estado
description: Muestra el tablero del flujo spec-driven de HEC — qué specs hay por proyecto, si están en borrador, en revisión o aprobadas, y el avance del build en cada rama (tareas hechas, verificada o rechazada) — con el siguiente paso sugerido. Usar cuando el usuario invoque /estado o pregunte "qué specs hay", "en qué va el proyecto", "qué falta", "quién tiene qué" o "estado de la spec N".
argument-hint: "[proyecto] [n]"
---

# /estado — tablero de specs y builds

```bash
HEC="node ${CLAUDE_SKILL_DIR}/../../scripts/hec.mjs"
```

Responde en español. Es una vista de solo lectura: no cambies ramas ni archivos.

1. Ejecuta `$HEC tablero [proyecto]`. Si llega un número, filtra esa fila. Si además estás en el repo de código, agrega `$HEC resumen <n>` para ver el detalle de las tareas.
2. Muestra una tabla por proyecto:

| # | Spec | Estado spec | Build (repo · rama) | Avance | Siguiente paso |
|---|---|---|---|---|---|

3. El siguiente paso sale de esta regla:

| Situación | Siguiente paso |
|---|---|
| `BORRADOR (local)` | terminar `/spec` y abrir el PR |
| `EN_REVISION` | revisar y hacer merge del PR (líder) |
| `APROBADA` sin build | `/build <n>` |
| `CONSTRUCCION` | `/build <n>` (continúa) |
| `LISTA_PARA_VERIFICAR` | `/verify <n>` |
| `VERIFICADA` | PR a dev, si no existe |
| `RECHAZADA` | `/build <n>` o `/spec … refinar` |

4. Los builds se leen de los clones locales de los repos de código (carpetas hermanas de hec-specs), incluyendo ramas `origin/*`. Si un repo no está clonado o falta `git fetch`, dilo en una línea. Los PR de spec se ven solo si `gh` está autenticado.
