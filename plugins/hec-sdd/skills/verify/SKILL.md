---
name: verify
description: Verifica en el repo de código que cada criterio de aceptación (CA-NN) de una spec de HEC tiene un test que lo nombra y que todo pasa, registra el resultado (VERIFICADA o RECHAZADA) en .hec/specs/<n>.json y prepara el PR a dev. Usar cuando el usuario invoque /verify, pida "verificar", "certificar", "probar la spec" o "¿está lista para PR?" de un issue de un proyecto HEC.
argument-hint: "<n>"
---

# /verify — verificar una spec construida

```bash
HEC="node ${CLAUDE_SKILL_DIR}/../../scripts/hec.mjs"
```

Responde en español. Esto es una verificación y no una revisión de código: comprueba que lo prometido en la spec se cumple.

## 0. Gate

`$HEC resumen <n>` en el repo de código.

| Estado | Qué hacer |
|---|---|
| `LISTA_PARA_VERIFICAR` | Sigue. |
| `CONSTRUCCION` | Detente: faltan tareas (muéstralas) y sugiere `/build <n>`. |
| `VERIFICADA` / `RECHAZADA` | Para reverificar hay que volver a construir: `$HEC estado <n> CONSTRUCCION` vía `/build`. Pregunta. |

Si `spec_cambio: true`, avisa: la spec cambió después del build y la verificación sería contra una versión vieja. Pregunta si seguir.

## 1. Cobertura de CA

`$HEC cobertura-ca <n>`

Si `sin_test` no está vacío, la spec **no se puede verificar**. Ofrece dos caminos:
- volver a `/build` para agregar los tests (recomendado);
- registrar `RECHAZADA` con la nota "CA sin test: …".

Un CA con `Test mínimo: manual` es la excepción: se verifica en el paso 3.

## 2. Correr las pruebas

En la rama del build, con el árbol limpio:

```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck
pnpm test
```

Si el CA es de integración y necesita la base de datos: `docker compose up -d db` (ver CLAUDE.md).

Mapea el resultado a cada CA usando el nombre de los tests (`CA-01: …`): el CA queda en `PASS` solo si **todos** sus tests pasan. Cuando un CA falla, distingue la causa:
- **implementación:** el producto no cumple el "Entonces";
- **test:** el test está mal escrito;
- **ambiente:** falta la base de datos, un puerto o una variable.

Los fallos de ambiente no rechazan la spec: arregla el ambiente o detente y dilo.

## 3. CA manuales o visuales

Para cada CA con `manual`, o un `e2e` visual sin automatizar, muestra los pasos de `test-plan.md` y pregúntale al usuario con AskUserQuestion si pasó o falló. No supongas el resultado.

## 4. Registrar

```bash
$HEC verificacion <n> --resultado PASS|FAIL --cas CA-01=PASS,CA-02=FAIL,... --comando "pnpm test" --nota "<causa breve si FAIL>"
git add .hec && git commit -m "test(specs): registrar verificación de #<n> (<PASS|FAIL>)"
```

Muestra una tabla con cada CA, su resultado y sus tests.

## 5. Si quedó VERIFICADA: PR a dev (pide confirmación)

1. Ofrece hacer push y abrir el PR. **Sin un sí explícito no hagas push.**
2. Con confirmación:
   - Haz `git push -u origin HEAD`.
   - Abre el PR con `gh pr create --base <dev | release si es bugfix desde release | main si es hotfix> --title "<tipo>(<alcance>): <descripción> (closes #<n>)"`.
   - El cuerpo del PR lleva: enlace a la spec en hec-specs (`<spec_dir>`), la tabla de CA y resultados, y cómo probarlo localmente.
3. Si la rama es `hotfix/*` o `bugfix/*` desde release, recuerda que después del merge hay que sincronizar el fix a `dev` (y a `release` en el caso de hotfix).

## Si quedó RECHAZADA

Resume qué falló y sugiere el siguiente paso:
- `/build <n>` si la causa es la implementación o el test;
- `/spec <proyecto>#<n> refinar` si el CA es ambiguo o imposible.
