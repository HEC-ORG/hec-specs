---
name: spec
description: Crea, refina o archiva una spec de HEC en el repo hec-specs a partir de un issue de GitHub (requirements.md con criterios CA-NN, design.md, tasks.md, test-plan.md) y abre el PR cuyo merge la aprueba. Usar cuando el usuario invoque /spec, pida "especificar", "escribir la spec", "refinar la spec" o "archivar la spec" de un issue o feature de un proyecto HEC (ej. canto#12). No implementa código: eso es /build.
argument-hint: "<proyecto>#<n> [refinar|archivar]"
---

# /spec — escribir la spec de un issue

El script de estado es la autoridad. Ejecútalo así (`$HEC` en el resto del documento):

```bash
HEC="node ${CLAUDE_SKILL_DIR}/../../scripts/hec.mjs"
```

Responde en español. Las reglas completas están en `CANON.md` de hec-specs; léelo si una situación no está cubierta aquí.

## 0. Entrada

- `$ARGUMENTS` = `<proyecto>#<n>` con modo opcional `refinar` o `archivar`.
- Si solo llega `<n>`, el proyecto sale del repo actual: busca el repo en `$HEC workspace`. Si no se puede deducir, pregunta.
- Ubica hec-specs con `$HEC root`. Si falla, muestra la ayuda que devuelve y detente.

## 1. Contexto, sin inventar

1. Lee el issue: `gh issue view <n> -R <org>/<issues_repo> --json title,body,labels,url`. `org` e `issues_repo` vienen de `$HEC workspace`. Si el issue no existe, detente. **Toda spec nace de un issue.**
2. Consulta `$HEC spec <proyecto> <n>`:
   - `aprobada: true` y sin modo: avisa que ya existe y ofrece `refinar`.
   - `solo_local: true`: hay un borrador; retómalo.
3. Lee `<root>/<proyecto>/PROYECTO.md` completo (contexto, modelo de datos y contrato vigentes) y el `CLAUDE.md` del repo de código si está a mano como carpeta hermana.

## 2. Rama en hec-specs

```bash
cd <root> && git checkout main && git pull --ff-only   # el pull se omite si no hay remoto
git checkout -b spec/<proyecto>-<n>-<slug>              # para refinar o archivar se usa el mismo patrón
```

El slug va en kebab-case, sin tildes, de 2 a 5 palabras, y se saca del título del issue. Confírmalo con el usuario solo si es ambiguo.

Spec nueva: `$HEC nueva <proyecto> <n> <slug> --titulo "<título del issue sin [Feature]>"`.

## 3. Redactar

Llena los 4 archivos y `areas` en `.metadata.json`. Reglas:

- **Criterios de aceptación** (`### CA-NN: título`):
  - Llevan Dado/Cuando/Entonces y un **Test mínimo** (unit | integration | e2e | manual), siempre el nivel más barato que lo prueba de verdad.
  - Cada CA describe un comportamiento observable. Nada de "el código usa X".
  - Unos 3 a 8 CA por spec. Si salen más de 10, propón dividir el issue.
- **design.md** solo describe lo que esta spec cambia. Si cambia el modelo de datos o el contrato de API, actualiza también `PROYECTO.md` en el mismo PR.
- **tasks.md**:
  - Formato `- [ ] T01 [área:backend] Verbo en imperativo … (CA-01)`.
  - Va en orden de ejecución, con una tarea por commit.
  - Las tareas de tests son explícitas y **todo CA aparece en al menos una tarea**.
  - Primero contrato y tipos, después backend, después frontend.
- **test-plan.md** tiene una fila por CA. Los tests deben llevar el ID en su nombre: `it("CA-01: …")`.
- **Dudas:** no las resuelvas inventando. Pregúntalas con AskUserQuestion, agrupadas de a 4 como máximo y con una opción recomendada. Lo que quede sin respuesta va a "Preguntas abiertas", y la spec **no** puede ir a PR con preguntas abiertas.

## 4. Validar

`$HEC validar <proyecto> <n>`. Corrige todos los `errores` y repite hasta `ok: true`. Los `avisos` muéstralos al usuario.

## 5. Mostrar y publicar (pide confirmación)

1. Muestra un resumen: título, CA con su línea "Entonces", número de tareas por área y los cambios a `PROYECTO.md`.
2. Pregunta si quiere hacer commit, push y abrir el PR en hec-specs. **Sin un sí explícito no hagas push.**
3. Con confirmación:
   ```bash
   git add <proyecto>/ && git commit -m "docs(specs): agregar spec <proyecto>#<n> <slug>"
   git push -u origin HEAD
   gh pr create --title "spec(<proyecto>#<n>): <título>" --body "<checklist de .github/pull_request_template.md, con la sección Spec llena>"
   gh issue comment <n> -R <org>/<issues_repo> --body "📄 Spec en revisión: <url del PR>. Al hacer merge queda aprobada y se puede correr /build <n>."
   ```
   Para refinar, el mensaje es `docs(specs): refinar spec <proyecto>#<n> …`. Para archivar, se pone `"archivada": true` y el mensaje es `docs(specs): archivar spec …`.
4. Si no hay remoto (repo aún local), quédate en el commit y dilo.

## Prohibido

- Escribir código del producto.
- Hacer merge del PR. Aprobar le corresponde a un humano.
- Editar specs directamente en `main`.
- Crear specs sin issue.
