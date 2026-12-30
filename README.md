# hec-specs

Specs de todos los proyectos de **HEC** y el plugin de Claude Code `hec-sdd`, que trae los comandos `/spec`, `/build`, `/verify` y `/estado`.

> Las reglas completas están en **[CANON.md](CANON.md)**. Este README es solo la guía de arranque.

## Instalación (una vez por colaborador)

```bash
# 1. Clonar hec-specs junto a los repos de código (carpetas hermanas)
mkdir -p ~/code/hec && cd ~/code/hec
git clone https://github.com/HEC-ORG/hec-specs.git
git clone https://github.com/HEC-ORG/canto.git

# 2. En Claude Code (en cualquiera de los dos repos):
/plugin marketplace add HEC-ORG/hec-specs
/plugin install hec-sdd@hec
```

Requisitos: Node 20+ (el proyecto usa Node 24 LTS), git y `gh` autenticado.

Para actualizar el plugin: `/plugin marketplace update hec`.

> Si otro plugin instalado trae un skill con el mismo nombre (por ejemplo, claude-mem trae `build`), usa el nombre completo con el prefijo del plugin: `/hec-sdd:spec`, `/hec-sdd:build`, `/hec-sdd:verify`, `/hec-sdd:estado`.

## Flujo en 30 segundos

```
1. Se crea el issue en el repo de código        → canto#12 "[Feature] Transponer tonalidad"
2. /spec canto#12                               → canto/12-transponer-tonalidad/ + PR en hec-specs
3. Un líder revisa el PR y hace merge           → la spec queda APROBADA
4. /build 12        (en canto)                  → rama feature/12-transponer-tonalidad, tarea por tarea
5. /verify 12       (en canto)                  → un test por CA, todo en verde → VERIFICADA
6. PR a dev "feat(songs): … (closes #12)"
```

`/estado` muestra el tablero de todas las specs. Si una sesión se corta, `/build 12` retoma desde la última tarea hecha, porque el estado vive en `.hec/specs/12.json` y no en el chat.

## Estructura

```
hec-specs/
├─ CANON.md                  reglas (fuente de verdad)
├─ workspace.json            proyectos → repos de código
├─ templates/                plantillas de spec
├─ canto/
│  ├─ PROYECTO.md            contexto, modelo de datos y contrato vigentes del proyecto
│  └─ <n>-<slug>/            una carpeta por spec
├─ .claude-plugin/marketplace.json
└─ plugins/hec-sdd/          skills + scripts/hec.mjs
```

## Agregar un proyecto nuevo de HEC

1. Crear el repo de código en HEC-ORG.
2. Agregarlo en `workspace.json`.
3. Crear `<proyecto>/PROYECTO.md`.
4. Hacer un PR con esos cambios.
