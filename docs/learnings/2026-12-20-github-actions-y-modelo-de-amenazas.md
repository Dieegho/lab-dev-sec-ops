# GitHub Actions, modelo de amenazas y estructura de docs

Fecha: 2026-12-20 · Fase 1

Preguntas hechas durante la fase 1, con sus respuestas, sobre el estado del repo en ese momento (`.github/workflows/ci.yml`, `docs/threat-model.md`).

---

## GitHub Actions

### ¿Cómo funciona GitHub Actions? ¿Por qué la carpeta `workflows`? ¿El nombre `ci.yml` es estándar?

GitHub busca automáticamente archivos `.yml` o `.yaml` dentro de `.github/workflows/`. Esa ruta es **obligatoria**: un archivo en otra ubicación no se ejecuta. Cada archivo es un **workflow independiente**.

La jerarquía es:

```
workflow (ci.yml)
 └── jobs (lint, test, build, ci-ok)   → cada job corre en una VM nueva y limpia
      └── steps                        → comandos o actions, uno tras otro dentro del job
```

Frente a GitLab: allá hay **un solo** `.gitlab-ci.yml` con nombre fijo. En GitHub el **nombre del archivo es libre** y se usa un archivo por tema. `ci.yml` es una **convención muy común**, no un estándar. En la pestaña Actions se muestra el `name: CI` declarado dentro del archivo. Otras convenciones habituales: `release.yml`, `codeql.yml`, `security.yml`.

Clave: **cada job es una máquina nueva**. Por eso `lint`, `test` y `build` hacen `checkout` cada uno; no comparten disco.

### Los jobs de `ci.yml`, ¿se ejecutan de forma lineal?

**No. Por defecto los jobs corren en paralelo.** El orden se define con `needs:`.

```
lint ──┐
test ──┼──► ci-ok
build ─┘
```

`lint`, `test` y `build` arrancan a la vez. `ci-ok` espera a los tres porque declara `needs: [lint, test, build]`. Lo que sí es secuencial son los **steps dentro de un job**. En términos de GitLab, equivale a no usar `stages` y trabajar solo con `needs` (un grafo de dependencias).

**La trampa que resuelve `ci-ok`:**
- si `test` falla, un job con `needs: [test]` normalmente queda **skipped**;
- GitHub cuenta un job *skipped* como **exitoso** cuando es un check obligatorio;
- sin `if: always()`, un PR con tests rotos podría pasar el ruleset.

Por eso `ci-ok` corre **siempre** (`if: always()`) y verifica explícitamente con `jq` que todos los resultados sean `success`. Así fallar significa fallar de verdad. Se vuelve relevante en la fase 2, cuando `ci-ok` pase a ser check obligatorio.

### ¿Qué hacen `on:` y `permissions:` al inicio del archivo? `permissions` se repite en tres jobs, excepto en `ci-ok`.

**`on:`** define **cuándo** corre el workflow:
- `pull_request`: en cada PR (al abrirlo y con cada push nuevo a su rama). Es la barrera **antes** del merge.
- `push` a `main`: vuelve a verificar **después** del merge, porque `main` combinado con otros cambios podría romperse aunque cada PR estuviera verde.
- No se usa `push` en todas las ramas para evitar que cada push a una rama con PR corra dos veces.

**`permissions:`** controla qué puede hacer el `GITHUB_TOKEN`, la credencial que GitHub inyecta automáticamente en cada job.
- **A nivel del archivo**, es el valor por defecto para todos los jobs.
- **Dentro de un job**, lo reemplaza para ese job.

¿Por qué importa? En `npm ci` se ejecuta código de terceros (scripts `postinstall`). Si una dependencia estuviera comprometida y el token tuviera `contents: write`, podría hacer push al repo. Con `contents: read` solo puede leer. Esto es **mínimo privilegio**.

Repetir `contents: read` en cada job es redundante con el valor global, pero `CLAUDE.md` lo exige ("explícito por job") como **cinturón y tirantes**: si alguien cambia el valor global, cada job sigue declarando lo que necesita, y quien revisa lo ve junto al job.

`ci-ok` tiene `permissions: {}`, es decir, **ningún permiso**: no hace checkout ni lee el repo, solo lee el contexto `needs`, que no requiere token. Si no necesita nada, no recibe nada.

### Fijar por SHA en vez de por versión, ¿se usa en producción?

Primero, una precisión: lo que se fija son **actions**, no imágenes. `actions/checkout@3d3c42e…` es **código JavaScript** de otro repositorio que se ejecuta en el runner **con el token y los secretos del workflow**. La "imagen" de la VM es `runs-on: ubuntu-latest`, que **no** está fijada.

**Sí, se usa en producción, y cada vez más.**
- Un tag como `v7` es **mutable**: el dueño, o un atacante que le robe la cuenta, puede moverlo a otro commit. Un SHA es **inmutable**.
- El caso real más conocido es `tj-actions/changed-files` (marzo de 2025): movieron sus tags a un commit malicioso que imprimía los secretos en los logs de miles de repos. Los repos fijados por SHA no se vieron afectados.
- La guía de *security hardening* de GitHub lo recomienda, y OpenSSF Scorecard (fase 10) lo mide en su check "Pinned-Dependencies". GitHub también ofrece una política de organización para exigirlo (verificar disponibilidad vigente).

**El costo:** los SHA no se actualizan solos. La solución estándar es **Dependabot** (fase 2), que abre PRs actualizando el SHA y el comentario `# v7.0.1`. Por eso se deja la versión en el comentario.

En la práctica, muchas empresas fijan por SHA las actions de terceros y algunas confían por tag en las oficiales (`actions/*`). El lab fija todo, que es lo más estricto.

**Para reflexionar:** en el proyecto quedan tres cosas "flotantes":
- `runs-on: ubuntu-latest` → se podría fijar a `ubuntu-24.04`;
- `node-version: 24` → toma el último 24.x;
- `FROM node:24-alpine` → es un tag, no un digest `@sha256:…`; encaja con la fase 6 (imagen base endurecida).

La pregunta de fondo: **¿qué tanto quiero que mi build sea reproducible y no cambie sin que yo lo sepa?**

### `lint` y `test` repiten pasos. ¿Se puede reutilizar? ¿Es buena práctica?

Hay cuatro formas, de la más simple a la más estructurada:

1. **Unirlos en un solo job.** Ahorra minutos de runner, pero se pierde el paralelismo y el check separado: un PR rojo ya no dice si falló el lint o los tests.
2. **Matrix.** Un solo job que se multiplica:
   ```yaml
   strategy:
     matrix:
       task: [lint, test]
   steps: … - run: npm run ${{ matrix.task }}
   ```
   Es la más corta y mantiene dos checks separados.
3. **Composite action** (`.github/actions/setup-app/action.yml`). Empaqueta `setup-node` + `npm ci` como un step reutilizable. Se parece a un `extends:` o a un anchor YAML de GitLab, pero sirve entre workflows.
4. **Reusable workflow** (`workflow_call`). Reutiliza jobs completos entre workflows o entre repos; es el `include:` de GitLab. Está planificado para la **fase 4**, y su versión entre repos para la fase 7.

**¿Es buena práctica?** Depende del tamaño. Con **dos** jobs que repiten tres steps, la duplicación es aceptable y se lee más fácil. Regla útil, la "regla de tres": abstraer cuando algo se repite tres veces. En CI la legibilidad pesa mucho, porque alguien va a depurar ese archivo bajo presión. Abstraer tendrá sentido en la fase 3 (más jobs de escaneo) o en la fase 4; por ahora la duplicación es una decisión, no un descuido.

---

## Modelo de amenazas

### ¿Cuál es el objetivo de la tabla?

Responde **"¿qué puede salir mal?"** *antes* de elegir herramientas. Adam Shostack lo resume en cuatro preguntas:

1. ¿En qué estamos trabajando? → sección **Assets**
2. ¿Qué puede salir mal? → filas **T1 a T8**
3. ¿Qué vamos a hacer al respecto? → columna **Status**
4. ¿Lo hicimos bien? → el PR demo en rojo es la evidencia

En este lab **justifica cada herramienta**: la fase 2 trae Gitleaks *porque* existe T2 (secretos en el repo). Sin la tabla, el lab cae en la trampa que el plan advierte: "instalar muchas herramientas sin entender qué detecta cada una". Por eso `CLAUDE.md` exige que cada nota de fase diga qué amenaza mitiga.

Se lee por filas. T1: el asset son los datos de las notas, la categoría es Information disclosure, la amenaza es una inyección SQL en `?q=` y la mitigación es una consulta parametrizada más un test que bloquea el PR.

### ¿Qué es STRIDE?

Un modelo de Microsoft (Kohnfelder y Garg, 1999) para **no olvidar tipos de amenaza**. Cada letra es la violación de una propiedad de seguridad:

| Letra | Amenaza | Propiedad que rompe | Ejemplo en el lab |
| --- | --- | --- | --- |
| **S** | Spoofing (suplantación) | Autenticación | Alguien usa un token de CI robado (T6) |
| **T** | Tampering (manipulación) | Integridad | Una imagen alterada llega a prod (T5) |
| **R** | Repudiation (repudio) | No repudio | "Yo no hice ese cambio", y no hay registro (T8) → commits firmados en fase 2 |
| **I** | Information disclosure | Confidencialidad | Inyección SQL que filtra notas (T1) |
| **D** | Denial of service | Disponibilidad | Un body enorme tumba la API (T7) |
| **E** | Elevation of privilege | Autorización | Un rol de nube con más permisos de los necesarios (T6) |

Es una **lista de chequeo**, no una fórmula: se recorre cada componente preguntando "¿le puede pasar S? ¿T? ¿R?…".

### Ideas para mejorar el modelo de amenazas

- **Diagrama de flujo de datos (DFD).** Formalmente, STRIDE se aplica a cada elemento de un DFD: el usuario, la API, la base de datos, el runner de CI y las **fronteras de confianza** entre ellos. Un Mermaid simple haría visible por qué se valida en `POST /notes`: ahí entra el dato no confiable.
- **Observación honesta sobre T1.** La API **no tiene autenticación**: `GET /notes` sin `q` ya devuelve todas las notas, así que en *esta* app la inyección no filtra nada que no fuera público. La lección sigue siendo válida, porque en una app real las notas serían por usuario (`WHERE owner = ?`) y la inyección se saltaría ese filtro. Conviene escribirlo en la nota de fase.
- **El "or alter" de T1 está algo exagerado.** `prepare()` de `node:sqlite` compila una sola sentencia, así que un `; DELETE …` no se ejecuta. El riesgo real es de lectura (por ejemplo, `UNION SELECT` hacia otras tablas).
- **Falta una fila de Spoofing para la API** ("sin autenticación"), marcada como fuera de alcance por diseño. Es mejor declarar un riesgo aceptado que omitirlo.
- **Probabilidad e impacto** (alto/medio/bajo) ayudan a priorizar cuando la tabla crezca.

### No entendí la observación sobre T1. ¿Cómo la resolverías?

**El problema en una frase:** la inyección SQL sirve para leer lo que **no deberías poder leer**, pero en esta app **todo ya se puede leer**.

```
GET /notes                     → devuelve TODAS las notas (legítimo, sin login)
GET /notes?q=' OR '1'='1       → con el código vulnerable, devuelve TODAS las notas
```

El atacante obtiene lo mismo que con la petición normal. La lección técnica sigue siendo válida (el test detecta el patrón peligroso), pero el **impacto** declarado no corresponde a esta app.

**Dónde sí duele:** en una app real cada usuario ve solo sus notas, y la consulta lleva un filtro que el usuario no controla:

```sql
SELECT * FROM notes WHERE owner = 'diego' AND title LIKE '%<q>%'
```

Con `q = ' OR 1=1 --` queda:

```sql
SELECT * FROM notes WHERE owner = 'diego' AND title LIKE '%' OR 1=1 --%'
```

`OR 1=1` vuelve verdadera toda la condición y `--` comenta el resto: se devuelven **las notas de todos los usuarios**. Eso sí es *Information disclosure*.

**Sobre "or alter":** `node:sqlite` compila **una sola sentencia** por `prepare()`, así que `'; DELETE FROM notes; --` falla. Lo que sí se puede es *leer más* (por ejemplo, `UNION SELECT` hacia otras tablas). La categoría correcta es **Information disclosure**, no Tampering.

**Detalle del payload de la demo:** `' OR '1'='1` funciona aquí porque genera `LIKE '%'`, que coincide con todo, no por el `OR`. En una consulta con filtro de dueño no filtraría nada; `' OR 1=1 --` sí.

**Cómo se resolvió (solo documentación, sin agregar login a la app):**
1. T1 en `docs/threat-model.md` pasó a *Information disclosure*, con el impacto real explicado.
2. Se agregó **T9** (Spoofing / Information disclosure: la API no tiene autenticación) como **riesgo aceptado, fuera de alcance por diseño**. Declarar un riesgo aceptado es mejor práctica que omitirlo.
3. `docs/phases/phase-01.md` tiene ahora un párrafo "Limitation on impact" y la descripción del ataque corregida.

---

## Otros

### ¿Debería subir `docs/superpowers/` a GitHub? ¿Por qué?

**Sí, con un matiz.**

A favor:
- El flujo definido en `CLAUDE.md` es spec → plan → ejecución. El plan es la evidencia del paso intermedio y muestra *cómo* se trabaja, algo valioso en un portafolio.
- El agente `.claude/agents/plan-implementer.md` busca los planes en `docs/superpowers/plans/`. Sin subirlos, en otro clon o en Codespaces el agente no encuentra nada.
- Los checkboxes marcados dejan una traza de qué se ejecutó.
- No contiene nada sensible.

El matiz: `superpowers` es el nombre de un plugin de Claude Code, no un concepto del proyecto, y a quien lee el repo no le dice nada. `docs/plans/` o `docs/phases/plans/` sería más claro. Si se cambia, también hay que actualizar la ruta en `plan-implementer.md`.

**Decisión:** se movió a `docs/plans/` el mismo día, y la ruta quedó registrada en `CLAUDE.md`.
