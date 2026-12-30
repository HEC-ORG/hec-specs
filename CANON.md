# Canon del flujo spec-driven de HEC

Este archivo manda sobre cualquier skill, README o costumbre. Si un skill contradice este archivo, gana este archivo y hay que corregir el skill.

## 1. Repos y roles

| Repo | Qué contiene | Quién escribe |
|---|---|---|
| `hec-specs` | Specs de todos los proyectos HEC, el canon, las plantillas y el plugin `hec-sdd` | `/spec` + revisión humana |
| `<repo de código>` (ej. `canto`) | Código y el avance del build en `.hec/specs/<n>.json` | `/build`, `/verify` |

`workspace.json` dice qué repos de código tiene cada proyecto. Para agregar un proyecto nuevo se agrega una entrada ahí y se crea la carpeta `<proyecto>/` con su `PROYECTO.md`.

**Ubicación local:** cada colaborador clona `hec-specs` y los repos de código **como carpetas hermanas**, por ejemplo:
```
~/…/hec/
├─ hec-specs/
└─ canto/
```
Si se clonan en otro lugar, se define la variable `HEC_SPECS_DIR`.

## 2. Identificador único

**El número del issue de GitHub del repo de código** (`issues_repo` en `workspace.json`) identifica todo:

| Artefacto | Formato | Ejemplo |
|---|---|---|
| Issue | `[Feature] …` / `[Bug] …` | canto#12 `[Feature] Transponer tonalidad` |
| Carpeta de la spec | `<proyecto>/<n>-<slug>/` | `canto/12-transponer-tonalidad/` |
| Rama de la spec (hec-specs) | `spec/<proyecto>-<n>-<slug>` | `spec/canto-12-transponer-tonalidad` |
| Rama de código | `feature/<n>-<slug>`, `bugfix/<n>-<slug>`, `hotfix/<n>-<slug>` | `feature/12-transponer-tonalidad` |
| Estado del build | `.hec/specs/<n>.json` en el repo de código | `.hec/specs/12.json` |
| PR de código | `feat(<alcance>): <descripción> (closes #<n>)` | `feat(songs): agregar transposición de tonalidad (closes #12)` |

Slug: kebab-case, sin tildes ni ñ, con 2 a 5 palabras.

## 3. Ciclo de vida

```
            hec-specs                                    repo de código (rama feature/<n>-…)
BORRADOR ──PR──► EN_REVISION ──merge──► APROBADA ──/build──► CONSTRUCCION ──► LISTA_PARA_VERIFICAR ──/verify──► VERIFICADA ──PR a dev──► (issue cerrado)
                                                                   ▲                                    │
                                                                   └────────────── RECHAZADA ◄──────────┘
```

### Estado de la spec (se calcula, no se escribe a mano)
| Estado | Condición |
|---|---|
| `BORRADOR` | La carpeta existe solo en local o en una rama `spec/…` sin PR |
| `EN_REVISION` | Hay un PR abierto desde `spec/<proyecto>-<n>-…` |
| `APROBADA` | **La carpeta está en `main` de hec-specs.** Hacer merge del PR equivale a aprobarla. |
| `ARCHIVADA` | `"archivada": true` en `.metadata.json` (en main) |

- `main` de hec-specs está protegida: solo cambia por PR revisado (CODEOWNERS).
- Para refinar una spec aprobada se abre otro PR. El build guarda el commit de la spec con que empezó (`spec_commit`). Si la spec cambia después, `/build` y `/verify` avisan (`spec_cambio: true`) y hay que decidir si se reabre el trabajo.

### Estado del build (lo escribe el script, en `.hec/specs/<n>.json`)
| Estado | Lo escribe | Condición para entrar |
|---|---|---|
| `CONSTRUCCION` | `/build` (`build-init`) | Spec `APROBADA` |
| `LISTA_PARA_VERIFICAR` | `/build` | Todas las tareas `hecha: true` |
| `VERIFICADA` | `/verify` | Cada CA tiene un test con su ID y todos pasan |
| `RECHAZADA` | `/verify` | Algún CA falla o no tiene test |

Transiciones permitidas: `CONSTRUCCION→LISTA_PARA_VERIFICAR`, `LISTA_PARA_VERIFICAR→VERIFICADA|RECHAZADA|CONSTRUCCION`, `RECHAZADA→CONSTRUCCION`, `VERIFICADA→CONSTRUCCION`. **Ningún estado se edita a mano:** todo pasa por `scripts/hec.mjs`.

El archivo `.hec/specs/<n>.json` viaja con la rama y entra a `dev` con el PR. Así cada repo conserva el historial de qué se construyó con qué versión de la spec.

## 4. Archivos de una spec

| Archivo | Obligatorio | Para qué |
|---|---|---|
| `.metadata.json` | sí | proyecto, issue, slug, título, áreas, archivada |
| `requirements.md` | sí | problema, alcance, **criterios de aceptación `### CA-NN`** con Dado/Cuando/Entonces y "Test mínimo" |
| `design.md` | sí | modelo de datos, contrato de API, frontend y decisiones (solo lo que cambia esta spec) |
| `tasks.md` | sí | `- [ ] T01 [área:x] … (CA-01)`, en orden de ejecución, incluyendo las tareas de tests |
| `test-plan.md` | sí | CA → nivel → archivo de test |

Reglas que el script valida:
- Los CA se detectan por encabezados `## / ### / #### CA-NN`.
- Las tareas, por líneas `- [ ] Tnn …`. `[repo:x]` filtra por repo en proyectos con varios repos.
- Un CA queda cubierto si algún archivo de test del repo de código menciona su ID. Convención: `it("CA-01: …")`.

## 5. Quién hace qué

| Paso | Comando | Dónde se corre |
|---|---|---|
| Crear o refinar una spec desde un issue | `/spec <proyecto>#<n>` | cualquiera de los dos repos |
| Aprobar | merge del PR en hec-specs (lo revisa un líder) | GitHub |
| Implementar | `/build <n>` | repo de código |
| Verificar | `/verify <n>` | repo de código |
| Ver el tablero | `/estado [proyecto]` | cualquiera de los dos repos |

Los bugs encontrados en `release` también llevan spec, aunque sea corta: el issue `[Bug]` lleva a `/spec`, que en ese caso describe el comportamiento esperado como CA. Después la rama es `bugfix/<n>-…`, cortada desde `release`.
