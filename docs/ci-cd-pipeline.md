# FinWise AI – CI/CD Pipeline

This document preserves the **step-by-step pipeline** vision for FinWise AI and explains how it maps to the **four-module monorepo** (React, Node.js, Python, MySQL). It complements [project-architecture.md](./project-architecture.md) without altering [development-plan.md](./development-plan.md) phases.

---

## 1. Original pipeline (reference)

1. **Source code management** – Git and GitHub; developers commit frontend (React), backend, and Python ML services.
2. **Pipeline trigger** – GitHub webhook notifies **Jenkins** on push; Jenkins starts the pipeline.
3. **Build automation** – For Java/Spring Boot, **Maven** compiles and packages a JAR. *For this project’s assigned backend (Node.js), use **npm ci** and **npm run build** instead.*
4. **Automated testing** – Jenkins runs tests: **JUnit** (if Java components exist), **pytest** (AI engine), **Jest/Vitest** (frontend/backend JS).
5. **Containerization** – **Docker** images for frontend, backend, and AI service.
6. **Image storage** – Push images to **Docker Hub** (or GitHub Container Registry).
7. **Deployment** – **Kubernetes** pulls images, manages replicas and scaling.
8. **Monitoring** – **Prometheus** collects metrics; **Grafana** dashboards and alerts.

---

## 2. Pipeline diagram (target)

```mermaid
flowchart TB
  GH[GitHub Push / PR]
  Jenkins[Jenkins Pipeline]
  BuildFE[npm build frontend]
  BuildBE[npm build backend]
  BuildAI[pytest + Docker AI]
  Test[Unit + integration tests]
  Docker[Docker build & push]
  K8s[Kubernetes deploy]
  Prom[Prometheus]
  Graf[Grafana]

  GH --> Jenkins
  Jenkins --> BuildFE
  Jenkins --> BuildBE
  Jenkins --> BuildAI
  BuildFE --> Test
  BuildBE --> Test
  BuildAI --> Test
  Test --> Docker
  Docker --> K8s
  K8s --> Prom
  Prom --> Graf
```

---

## 3. GitHub Actions (PR checks until Jenkins is ready)

The repository includes `.github/workflows/ci.yml` to run on every push and pull request:

| Job | Path trigger | Commands (when present) |
|-----|--------------|-------------------------|
| `frontend` | `frontend/**` | `npm ci`, `npm test`, `npm run build` |
| `backend` | `backend/**` | `npm ci`, `npm test` |
| `ai-engine` | `ai-engine/**` | `pip install`, `pytest` |
| `database` | `database/**` | Validate SQL/migration naming (light check) |

Jobs skip gracefully if `package.json` or `requirements.txt` do not exist yet.

---

## 4. Jenkinsfile sketch (for Member 4 / DevOps)

When Jenkins is configured, a multibranch pipeline can use stages like:

```groovy
stage('Frontend') {
  dir('frontend') {
    sh 'npm ci && npm test && npm run build'
  }
}
stage('Backend') {
  dir('backend') {
    sh 'npm ci && npm test'
  }
}
stage('AI Engine') {
  dir('ai-engine') {
    sh 'pip install -r requirements.txt && pytest'
  }
}
stage('Docker') {
  sh 'docker compose -f docker/docker-compose.yml build'
}
stage('Push') {
  // push to registry with commit SHA tag
}
stage('Deploy') {
  // kubectl apply -f k8s/ ...
}
```

Adjust registry credentials and cluster context in Jenkins credentials store.

---

## 5. Docker images (naming convention)

| Image | Dockerfile location | Tag example |
|-------|---------------------|-------------|
| `finwise-frontend` | `docker/frontend.Dockerfile` | `finwise-frontend:1.0.0-<sha>` |
| `finwise-backend` | `docker/backend.Dockerfile` | `finwise-backend:1.0.0-<sha>` |
| `finwise-ai` | `docker/ai.Dockerfile` | `finwise-ai:1.0.0-<sha>` |

Use the same tag across Kubernetes manifests for a given release.

---

## 6. Kubernetes (minimal service map)

| Deployment | Service port | Ingress path |
|------------|--------------|--------------|
| frontend | 80 | `/` |
| backend | 4000 | `/api` |
| ai-engine | 8000 | internal only (ClusterIP) |
| mysql | 3306 | internal only |

AI engine should **not** be exposed publicly; only the backend calls it.

---

## 7. Secrets and configuration

- **Never** store production secrets in the Git repo.
- Use Jenkins credentials, Kubernetes Secrets, or a vault for `JWT_SECRET`, `MYSQL_PASSWORD`, `LLM_API_KEY`, `AI_ENGINE_API_KEY`.
- Non-secret config via ConfigMaps (API URLs, feature flags).

---

## 8. Release checklist

- [ ] All CI jobs green on `main`
- [ ] Images tagged and pushed
- [ ] Migrations applied on staging DB
- [ ] Smoke test on staging (see [integration-guide.md](./integration-guide.md))
- [ ] Prometheus targets healthy; Grafana dashboards loaded
- [ ] Rollback plan documented (previous image tags)

---

**Project:** FinWise AI