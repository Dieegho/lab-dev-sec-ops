# Plan laboratorio DevSecOps con GitHub Actions

Dec 16, 2026 · @Diego

## Contexto y decisiones

El objetivo es construir, sin gastar dinero, un laboratorio público en GitHub que enseñe prácticas modernas de DevSecOps y GitHub Actions usando una app demo pequeña, y que sirva además como portafolio. Quien lo construye viene de GitLab; la meta es dominar el equivalente en GitHub, que aparece en muchas ofertas laborales.

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Repositorio | Un solo monorepo público en GitHub | Un PR puede tocar app, Dockerfile e infraestructura a la vez; una sola configuración de seguridad; mejor como portafolio |
| Lenguaje de la app | Node.js (Express o Fastify) con Vitest o Jest | Muy difundido; todas las herramientas del plan lo soportan |
| Nube | AWS emulada localmente, sin cuenta real al inicio | Costo cero; la teoría de IAM, S3 y OIDC se estudia igual |
| Kubernetes | kind o k3d solo en la máquina local, en la fase 8 (extensión) | No complica el núcleo; los manifiestos se escanean en CI sin necesitar cluster |
| Entorno local | Docker o Podman, Node LTS con un gestor de versiones y devcontainer opcional | El lab se levanta igual en cualquier máquina o en Codespaces |
| Herramientas | Gratis y open source como elección; alternativas enterprise listadas por conocimiento | Aprender el concepto con OSS y conocer qué se usa en empresas |
| Ritmo | 3 a 4 horas por semana | Núcleo (fases 1 a 6) en 10 a 15 semanas; plan completo en 17 a 25 semanas (4 a 6 meses) |
| Seguridad del repo | Cero datos reales: sin IDs de cuentas AWS ni nombres internos de ninguna empresa | El repo es público |

Principios de trabajo:

- Cada herramienta responde una pregunta de seguridad concreta; se agrega una capa por vez.
- Cada etapa se rompe a propósito con una vulnerabilidad sembrada, se ve fallar el pipeline y luego se corrige.
- Los escaneos deben bloquear (por ejemplo, severidad HIGH o superior), no solo informar.
- Cada fase deja algo publicable, de modo que el repo sirve aunque se detenga a mitad de camino.
- El lab traduce a GitHub y a herramientas open source lo que una empresa hace con herramientas comerciales; ahí está su valor frente a un tutorial genérico.
- El plan se divide en un núcleo que conviene terminar y una extensión opcional; abandonar la extensión no invalida lo hecho.
- Es un lab de una sola persona: una sola cuenta de GitHub, nada de pago y, ante dos formas de hacer algo, la más simple que igual enseñe el concepto.

## Arquitectura y estructura del repositorio

En cada pull request las capas de seguridad corren en paralelo y solo un build verde llega a firmarse y publicarse; todo vive en un monorepo (salvo el repo de plataforma de la fase 7) con estas carpetas:

```text
.
├── app/            API Node.js, tests y Dockerfile
├── infra/
│   ├── aws/        Terraform con fallas intencionales, tres ambientes
│   └── github/     repo, rulesets y environments como código
├── k8s/            Helm chart y manifiestos (fase 8)
├── policies/       reglas Conftest/OPA y Kyverno
├── docs/
│   ├── adr/        una decisión por herramienta
│   └── phases/     una nota por fase
├── CLAUDE.md       reglas del proyecto para Claude Code
└── .github/
    ├── workflows/  CI, seguridad, release y escaneos programados
    ├── dependabot.yml
    └── CODEOWNERS
```

Organización de los workflows:

- Un archivo por tema (CI, seguridad del código, IaC, contenedor, DAST, release, Scorecard) para leerlos y reutilizarlos con facilidad.
- Filtros `paths:` para que el escaneo de IaC solo corra cuando cambia `infra/` y el de la imagen cuando cambia `app/`.
- Un escaneo programado (`schedule`) que revisa a diario las dependencias y la imagen, porque aparecen CVEs nuevos aunque el código no cambie.
- Un job final agregador, que siempre corre y depende de los demás, es el único check obligatorio del ruleset: un workflow saltado por su filtro de rutas deja su check pendiente y bloquearía el PR.
- La imagen se construye y escanea dentro del PR sin publicarse; tras el merge, esa misma imagen se firma, se publica una sola vez y se promueve por digest, no por tag.

*Diagram: Cinco checks bloquean el PR; tras el merge, una sola imagen se promueve (pipeline · 5 checks en paralelo, 1 compuerta, 4 pasos tras el merge)*

Los checks corren a la vez, incluido el escaneo de la imagen construida en el PR; si alguno falla, el PR queda bloqueado. Tras el merge, esa misma imagen se firma, se publica en GHCR y se promueve por digest hasta el despliegue simulado.

## Ruta por fases

La ruta tiene un núcleo de seis fases (10 a 15 semanas a 3 o 4 horas semanales) y una extensión de cuatro fases más (7 a 10 semanas); el repo es publicable al cerrar el núcleo, y cada fase de la extensión suma sin bloquear lo anterior. El total estimado es de 17 a 25 semanas (4 a 6 meses).

| Fase | Nivel | Foco | Qué se agrega | Entregable publicable | Semanas |
| --- | --- | --- | --- | --- | --- |
| 1 | Núcleo | Base | App Node.js mínima con 2 o 3 endpoints (por ejemplo, una API de notas con SQLite: solo lo necesario para sembrar vulnerabilidades), tests, Dockerfile y workflow CI simple (lint, test, build); CLAUDE.md del proyecto, primer ADR, modelo de amenazas liviano (STRIDE en una tabla Markdown) y README inicial en inglés con resumen en español | CI verde en cada PR | 1 a 2 |
| 2 | Núcleo | Higiene del repo | Detección de secretos con hooks de pre-commit y en CI, Dependabot, higiene de npm (lockfile obligatorio, npm ci, --ignore-scripts), lint de Dockerfile, rulesets con checks obligatorios, CODEOWNERS (sin aprobaciones de PR obligatorias, porque trabaja una sola persona) y commits firmados | PR bloqueado si hay un secreto o falla el CI | 1 a 2 |
| 3 | Núcleo | Código, dependencias e imagen | SAST, SCA, escaneo de la imagen construida en el PR, SARIF hacia la pestaña Security, umbral de severidad que bloquea, con excepciones justificadas y con fecha de vencimiento (incluidas las vulnerabilidades sin parche); inicio de la tabla de equivalencias entre un entorno enterprise y el stack OSS | Hallazgos sembrados detectados, bloqueados y corregidos | 2 |
| 4 | Núcleo | Lo propio de GitHub: OIDC, environments y workflows reutilizables | Tres environments (dev, test, prod) con required reviewers, imagen publicada una sola vez en GHCR y promovida por digest, despliegue a LocalStack como service container del runner, OIDC a nivel conceptual, aprobación manual en prod y workflows reutilizables dentro del mismo repo | Pipeline que promueve la misma imagen entre ambientes y exige aprobación en prod | 2 a 3 |
| 5 | Núcleo | IaC, políticas y GitHub como código | Terraform con fallas intencionales y tres ambientes, roles cross-account y trust policies OIDC por ambiente, linters, escáner de IaC, políticas con Conftest, AWS emulado; repo, rulesets y environments definidos con el provider de GitHub | PR rechazado por bucket público o security group abierto; configuración del repo reproducible | 2 a 3 |
| 6 | Núcleo | Cadena de suministro | SBOM, firma sin llaves, attestation de procedencia, escaneo de licencias, imagen base endurecida, VEX básico y EPSS para priorizar hallazgos, versionado con tags semver | Release con imagen firmada, SBOM y VEX adjuntos | 2 a 3 |
| 7 | Extensión | Repo de plataforma | Workflows reutilizables movidos a un segundo repo, versionados por tag o SHA y consumidos desde el repo principal | Dos repos que simulan un equipo de plataforma y uno de producto | 1 a 2 |
| 8 | Extensión | Kubernetes y GitOps | Helm chart, kubeconform y kube-linter en CI, Kyverno y Argo CD en kind local; opcionalmente kind dentro del runner | Despliegue local con políticas aplicadas | 2 a 3 |
| 9 | Extensión | DAST, secretos y detección | ZAP baseline, gestión de secretos con SOPS y age (External Secrets solo si se hizo la fase 8), Falco opcional | App probada dinámicamente y secretos fuera del repo | 2 a 3 |
| 10 | Extensión | Postura, métricas y cierre | Scorecard, zizmor y actionlint, comparativa de escáneres (Trivy, Grype, OSV-Scanner), Renovate frente a Dependabot, métricas DORA y tiempos de escaneo, reporte consolidado, README final | README con badges, puntaje de postura y tabla de métricas | 2 |

Criterio de avance entre fases: una fase termina cuando se plantó al menos una vulnerabilidad o error de configuración, el pipeline lo detectó y bloqueó, la corrección quedó documentada en `docs/phases/` y la elección de herramienta en un ADR; la nota indica qué amenaza del modelo mitiga la fase. El lab puede darse por terminado al cerrar cualquier fase.

## Prácticas transversales

Cinco prácticas atraviesan todas las fases y se construyen de a poco, sin ser fases propias.

**1. Equivalencias con un entorno enterprise.** Una tabla que crece desde la fase 3 y que traduce lo que se hace en una empresa a su equivalente en el lab. Se redacta en términos genéricos, sin nombres ni detalles internos de ninguna empresa, porque el repo es público.

| Capa | Entorno enterprise típico | Equivalente en el lab |
| --- | --- | --- |
| Pipeline | CI centralizado con plantillas compartidas y etapas de build comunes | Workflows reutilizables (fase 4) y repo de plataforma (fase 7) |
| SAST y SCA | Plataforma comercial cuyo gate bloquea la promoción a QA y producción | CodeQL, Semgrep y Trivy, con checks obligatorios en los rulesets |
| Imagen | Escáner comercial de imagen (aplicación y sistema operativo) | Trivy y Grype sobre una imagen base endurecida |
| Gate de vulnerabilidades | Job de validación antes de promover | Umbral de severidad en CI y environments con aprobación |
| Multi-cuenta | Una cuenta AWS por ambiente, roles cross-account y producción gestionada por otro equipo | Tres environments, OIDC, trust policies en Terraform y required reviewers |
| Onboarding de equipos | Automatización de repos, accesos, variables y pipelines | GitHub como código con el provider de Terraform |

**2. ADRs (registros de decisiones).** Una decisión por herramienta en `docs/adr/`, con contexto, decisión, alternativas (incluida la opción enterprise del catálogo) y consecuencias. Muestran criterio y sirven de portafolio.

**3. Trabajo con Claude Code.** Un CLAUDE.md y reglas definidas a nivel de proyecto, no de usuario; cada fase se plantea como una especificación corta con su criterio de avance, y el propio CI verifica el resultado. Los ADRs y el glosario del proyecto se actualizan con cada fase.

**4. Métricas.** Desde la fase 3: tiempo de ejecución de cada escaneo, falsos positivos descartados y tiempo hasta corregir cada hallazgo sembrado. En la fase 10 se muestra cómo se medirían las métricas DORA (frecuencia de despliegue y tiempo de entrega); en un lab de una persona son un ejercicio, no un indicador.

**5. Idioma.** README y documentación del repo en inglés con un resumen en español, para ampliar el alcance como portafolio.

## Herramientas por capa: gratis y enterprise

Para cada capa del pipeline hay una opción gratuita suficiente para el lab y alternativas comerciales que se ven en empresas; la última columna marca la sugerida para empezar.

| Capa | Gratis / open source | Enterprise o de pago | Sugerida para el lab |
| --- | --- | --- | --- |
| Secretos | Gitleaks, TruffleHog, secret scanning y push protection de GitHub (gratis en repos públicos) | GitHub Secret Protection, GitGuardian, TruffleHog Enterprise | Gitleaks |
| SAST (análisis de código) | CodeQL (gratis en repos públicos), Semgrep Community, SonarQube Community, ESLint con plugins de seguridad | GitHub Code Security, Semgrep AppSec Platform, SonarQube (planes de pago), Checkmarx, Veracode, Fortify, Snyk Code | CodeQL y Semgrep |
| SCA (dependencias) | Dependabot, Trivy, OSV-Scanner, Grype, npm audit, OWASP Dependency-Check | Snyk Open Source, Mend, Black Duck, JFrog Xray, Sonatype Lifecycle | Dependabot y Trivy |
| Contenedores | Trivy, Grype, Hadolint (lint de Dockerfile), Dockle | Docker Scout (planes de pago), Snyk Container, Aqua, Prisma Cloud, Anchore Enterprise, Sysdig | Trivy y Hadolint |
| IaC (Terraform) | Checkov, Trivy config (absorbió a tfsec), tflint, KICS | Prisma Cloud (Checkov comercial), Snyk IaC, Wiz, HCP Terraform con políticas Sentinel | Checkov y tflint |
| Política como código | OPA con Conftest, Kyverno, OPA Gatekeeper | HashiCorp Sentinel, Nirmata (Kyverno comercial), Prisma Cloud | Conftest |
| SBOM | Syft, Trivy (modo SBOM), CycloneDX CLI, OWASP Dependency-Track para gestionarlos | Anchore Enterprise, FOSSA, Black Duck, Snyk | Syft |
| Firma y procedencia | Cosign y Sigstore (firma sin llaves), attestations de GitHub, generador SLSA, in-toto | AWS Signer, Chainguard, JFrog | Cosign y attestations de GitHub |
| DAST (app corriendo) | OWASP ZAP, Nuclei, Nikto | Burp Suite Professional o Enterprise, Invicti, Acunetix, StackHawk, Rapid7 InsightAppSec | ZAP baseline |
| Postura del repo y los workflows | OpenSSF Scorecard, zizmor, actionlint, Harden-Runner (nivel comunitario) | StepSecurity (planes de pago), GitHub Advanced Security, Cycode, Legit Security | Scorecard, zizmor y actionlint |
| Kubernetes y runtime | kubeconform, kube-linter, Kyverno, Falco, Trivy Operator, kube-bench | Sysdig Secure, Prisma Cloud, Wiz, Aqua, Falcon Cloud Security, AWS GuardDuty para EKS | kubeconform y Kyverno (fase 8) |
| Postura en AWS (requiere cuenta real) | Prowler, ScoutSuite, Steampipe, Cloudsplaining | AWS Security Hub, Config, Inspector y GuardDuty; Wiz; Orca | Solo estudiar; no entra al lab sin cuenta real |
| Gestión central de hallazgos | pestaña Security de GitHub con SARIF, DefectDojo | GitHub Advanced Security, GitLab Ultimate, Snyk, Wiz, Cycode | Pestaña Security de GitHub |

Capas adicionales que entran en el núcleo y la extensión:

| Capa | Gratis / open source | Enterprise o de pago | Sugerida para el lab |
| --- | --- | --- | --- |
| GitHub como código (fase 5) | Terraform u OpenTofu con el provider de GitHub (repos, rulesets, environments) | Políticas de organización de GitHub Enterprise, HCP Terraform | Provider de GitHub |
| Licencias (fase 6) | Trivy (modo licencias), ScanCode Toolkit, license-checker de npm | FOSSA, Black Duck, Snyk, Mend | Trivy |
| Imagen base endurecida (fase 6) | Imágenes distroless de Google, Alpine | Chainguard Images, Docker Hardened Images (revisar condiciones vigentes), Red Hat UBI con soporte | Distroless |
| VEX y priorización (fase 6) | OpenVEX, EPSS (probabilidad pública de que una vulnerabilidad sea explotada) | Plataformas de priorización como Snyk, Wiz, Cycode o Apiiro | OpenVEX básico y EPSS |
| Gestión de secretos (fase 9) | SOPS con age, OpenBao (fork abierto de Vault), External Secrets Operator | AWS Secrets Manager, HashiCorp Vault Enterprise o HCP Vault, CyberArk | SOPS |
| Actualización de dependencias (fase 10) | Dependabot, Renovate | Mend Renovate alojado, correcciones automáticas de Snyk | Dependabot, con Renovate para comparar |

Notas sobre la tabla:

- Los planes, límites gratuitos y licencias cambian con frecuencia (por ejemplo, GitHub reorganizó Advanced Security en dos productos); la información es de conocimiento general a diciembre de 2026 y conviene verificarla en los sitios oficiales antes de depender de ella.
- En repos públicos GitHub incluye gratis CodeQL, secret scanning, Dependabot y minutos de Actions; en repos privados varias de esas funciones son de pago.
- Conviene una herramienta por capa al comienzo; duplicar herramientas solo sirve para comparar resultados una vez entendida cada una.
- Trivy cubre SCA, imagen, IaC, licencias y SBOM; conviene usarlo como columna vertebral y sumar otra herramienta solo donde aporta algo distinto, como CodeQL en SAST o Checkov en políticas de IaC.

## GitHub Actions: qué aprender y equivalencias con GitLab

El aprendizaje de Actions se reparte en tres niveles: fundamentos, reutilización y seguridad de los propios workflows, que es la parte más propia de DevSecOps.

**Fundamentos**

- Triggers: `push`, `pull_request`, `schedule`, `workflow_dispatch`.
- Jobs, steps, `needs` y matrix.
- Cache, artifacts, variables y secrets.
- Filtros por rutas (`paths:`) para que cada workflow corra solo cuando cambia lo que le corresponde.
- `act` para probar workflows en la máquina local sin gastar minutos.

**Reutilización y control de despliegue**

- Reusable workflows y composite actions.
- Environments con *required reviewers* y secretos por entorno.
- Rulesets o branch protection con checks obligatorios, CODEOWNERS y commits firmados.

Repo de plataforma (fase 7): los workflows reutilizables se mueven a un segundo repo, se versionan con tags o SHA y se consumen desde el repo principal, como lo haría un equipo de producto con las plantillas de un equipo de plataforma. En organizaciones con planes de pago, los rulesets de organización pueden exigir que un workflow determinado pase antes del merge; conviene verificar su disponibilidad según el plan.

**Seguridad de los workflows**

- `permissions:` mínimos por job (por defecto solo lectura).
- Actions de terceros fijadas por SHA de commit, no por tag, y mantenidas con Dependabot.
- Riesgos de `pull_request_target` y de inyección mediante expresiones como `${{ github.event... }}`.
- OIDC hacia AWS en lugar de llaves de larga duración.
- Análisis estático de los propios workflows con zizmor y actionlint.

**Equivalencias para quien viene de GitLab**

| GitLab | GitHub |
| --- | --- |
| `.gitlab-ci.yml` | Archivos en `.github/workflows/`, uno por tema |
| stages | jobs con `needs` |
| `rules:` y `only` | `if:` y filtros `paths:` y `branches:` |
| `include:` y templates | Reusable workflows y composite actions |
| CI/CD variables | Secrets y Variables (repo, entorno u organización) |
| Environments con aprobaciones | Environments con required reviewers |
| Merge request | Pull request |
| Protected branches | Rulesets y branch protection |
| Container Registry | GHCR (`ghcr.io`) |
| Runners | Runners alojados por GitHub o self-hosted |
| Security scanning de Ultimate | CodeQL, Dependabot y secret scanning, más las herramientas OSS de este plan |
| Pages | GitHub Pages |

En entornos enterprise se usan GitHub Enterprise Cloud o Server, runners self-hosted gestionados con Actions Runner Controller sobre Kubernetes, runners de mayor tamaño y políticas de organización que restringen qué actions pueden usarse; nada de eso hace falta en el lab, pero conviene conocer los términos.

## AWS sin gastar dinero

Todo el contenido de AWS del lab se escribe como código y se prueba contra emulación local o análisis estático, sin crear recursos reales ni cuenta.

| Necesidad | Gratis / open source | Enterprise o de pago |
| --- | --- | --- |
| Definir infraestructura | Terraform u OpenTofu | HCP Terraform, Spacelift, AWS CloudFormation con Control Tower |
| Emular servicios AWS | LocalStack (revisar sus condiciones de licencia y edición vigentes), Moto | Cuentas AWS reales por entorno, con Organizations |
| Probar workflows localmente | `act` | Runners self-hosted o de mayor tamaño en GitHub Enterprise |
| Kubernetes local | kind, k3d, minikube | Amazon EKS |
| Validar IAM y políticas | Checkov, Conftest, Cloudsplaining sobre archivos | IAM Access Analyzer, Security Hub, Config |
| Autenticación del pipeline | Estudio del flujo OIDC con trust policy escrita en Terraform | OIDC real entre GitHub y AWS con roles por entorno |

Lo que no se puede probar de verdad sin cuenta real:

- El intercambio OIDC real entre GitHub y AWS: se estudia escribiendo el proveedor de identidad y la trust policy del rol en Terraform y validándolos con Checkov.
- Servicios de postura como Security Hub, GuardDuty o Inspector.

Si más adelante se quiere probar en AWS real: usar una cuenta personal nueva, crear antes un presupuesto con alarma de 1 USD en AWS Budgets, evitar recursos que cobran por hora (NAT Gateway, EC2 encendidas, RDS) y destruir todo con `terraform destroy` al terminar cada sesión.

Teoría de AWS que el lab permite practicar con emulación:

- IAM: roles, políticas de mínimo privilegio y trust policies.
- S3: acceso público, cifrado, versionado y logging.
- Redes: security groups y VPC definidos en Terraform.
- Un Lambda o un bucket S3 en LocalStack, levantado como service container del runner, como destino del despliegue simulado.

**Modelo de tres ambientes (fases 4 y 5)**

- Dev, test y prod como tres GitHub Environments, cada uno con su rol asumido por OIDC y su propio estado de Terraform.
- Tres “cuentas” emuladas con identificadores ficticios; conviene revisar en la documentación vigente de LocalStack cómo separa cuentas.
- Roles cross-account y trust policies escritos en Terraform y validados con Checkov y Conftest; el rol de prod solo puede asumirse desde el environment protegido.
- Aprobación manual en prod: el propio dueño del repo es el required reviewer del environment; en una empresa ese revisor sería otra persona (separación de funciones), y así se explica en el ADR.

## Portafolio, trampas y siguiente paso

El repo público funciona como portafolio si cada fase deja evidencia visible y nada sensible.

**Para el portafolio**

- README con diagrama de arquitectura, badges del pipeline, índice por fases y la tabla de equivalencias GitLab a GitHub.
- Vulnerabilidades sembradas claramente rotuladas como intencionales, en un PR demo-vulnerabilities/phase-N por fase que queda abierto y en rojo como evidencia; los secretos falsos usan patrones claramente ficticios para no chocar con la push protection de GitHub.
- Resultados visibles: SARIF en la pestaña Security, imágenes firmadas en GHCR y releases con SBOM adjunto.
- Una nota por fase en `docs/phases/` con qué se plantó, qué detectó cada herramienta y cómo se corrigió.

**Trampas a evitar**

- Instalar muchas herramientas sin entender qué detecta cada una.
- Dejar todos los escaneos como informativos, sin que ninguno bloquee.
- Perseguir falsos positivos hasta perder el foco; conviene aprender a suprimirlos con justificación escrita.
- Subir credenciales reales, IDs de cuentas AWS o nombres internos de cualquier empresa al repo público.
- Querer replicar la complejidad de producción; el objetivo es entender los conceptos.

**Siguiente paso**

Crear un proyecto nuevo en Claude, adjuntar este documento como contexto y pedir como primer entregable la fase 1: estructura del repositorio, CLAUDE.md del proyecto, app Node.js mínima, Dockerfile, primer ADR, modelo de amenazas y el primer workflow de CI, avanzando fase por fase según la ruta de este plan.

Preguntas abiertas para decidir al empezar:

- [ ] Nombre del repositorio y licencia (por ejemplo MIT).
- [ ] Express o Fastify para la app.
- [ ] CodeQL, Semgrep o ambos en la fase 3.
- [ ] Si la extensión (fases 7 a 10) se hace completa, por partes o queda para después.

## Nota: marcos de referencia (lectura, no entregable)

Estos marcos ordenan la teoría de seguridad; no forman parte de ninguna fase y se pueden leer en paralelo cuando haya tiempo.

| Marco | Qué es | Dónde aparece en el lab |
| --- | --- | --- |
| OWASP Top 10 | Lista de los riesgos más comunes en aplicaciones web | Fases 3 (SAST) y 9 (DAST) |
| CIS Benchmarks | Guías de configuración segura para Docker, Kubernetes, AWS y otros | Fases 3, 5 y 8; Checkov y kube-bench verifican controles de estas guías |
| SLSA | Niveles de madurez para proteger la cadena de suministro: quién construyó lo que despliegas y cómo | Fase 6 |
| NIST SSDF | Marco de prácticas de desarrollo seguro de software | Transversal |
| OWASP DSOMM | Modelo de madurez DevSecOps para medir el avance de un equipo por dimensiones | Fase 10 |

Certificaciones relacionadas, solo como referencia opcional y a verificar en su sitio oficial: la de GitHub Actions, AWS Security Specialty y CKS (Kubernetes).
