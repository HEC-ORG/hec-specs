# CLAUDE.md — hec-specs

Repo de **specs** de los proyectos HEC y del plugin `hec-sdd`. Aquí no hay código de producto.

- Las reglas del flujo están en `CANON.md`, que manda sobre todo lo demás.
- El contexto vigente de cada proyecto está en `<proyecto>/PROYECTO.md` (modelo de datos, contrato y decisiones).
- Las specs se crean, refinan o archivan **solo** con `/spec <proyecto>#<n>`, siempre en una rama `spec/<proyecto>-<n>-<slug>` y con PR. Hacer merge del PR equivale a aprobar la spec. Nunca hagas commit directo a `main`.
- Los estados se calculan con `node plugins/hec-sdd/scripts/hec.mjs`. No se escriben a mano.
- Los commits van en español con Conventional Commits: `docs(specs): …` para specs y `feat(sdd): …` o `fix(sdd): …` para el plugin.
- Si cambias el plugin, sube `version` en `plugins/hec-sdd/.claude-plugin/plugin.json` y prueba el script con un spec de ejemplo antes de abrir el PR.
