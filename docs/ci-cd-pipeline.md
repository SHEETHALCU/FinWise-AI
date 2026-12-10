# FinWise AI – CI/CD Pipeline

This document preserves the **step-by-step pipeline** already recorded for FinWise AI and explains how to run it with the **four-module monorepo** (React, backend API, Python AI, MySQL). It does not change [development-plan.md](./development-plan.md) phases.

**Stack conflicts (Spring Boot vs Node.js):** see [technology-alignment.md](./technology-alignment.md).

---

## 1. Team-documented pipeline (original wording)

The following is the pipeline description committed earlier in `docs/project-architecture.md`. Deployment stages stay valid; build/test steps for the backend are mapped in [§1.1](#11-build-and-test-mapping).

**Step-by-step pipeline explanation**

1. **Source code management – Git and GitHub**  
   Developers write code for the React frontend, Spring Boot backend and Python ML services. They commit and push changes to GitHub.

2. **Pipeline trigger – Jenkins**  
   A GitHub webhook automatically notifies Jenkins whenever new code is pushed. Jenkins starts the CI/CD pipeline.

3. **Build automation – Maven**  
   Maven compiles the Java Spring Boot application, resolves project dependencies and generates the executable JAR file.

4. **Automated testing**  
   Jenkins executes automated tests to verify application functionality. JUnit is used for Java testing and Pytest for Python testing.

5. **Containerization – Docker**  
   Docker packages the frontend, backend and ML services into separate container images.

6. **Image storage – Docker Hub**  
   Successfully built Docker images are pushed to Docker Hub for centralized storage and retrieval.

7. **Deployment – Kubernetes**  
   Kubernetes pulls the container images and deploys the application. It manages replicas, service availability and scaling.

8. **Monitoring – Prometheus**  
   Prometheus continuously collects application performance, CPU, memory and availability metrics.

9. **Visualization – Grafana**  
   Grafana displays the collected metrics through dashboards and provides alerts when application performance or availability degrades.

### 1.1 Build and test mapping

Member 2 is assigned **Node.js + Express** in `task-allocation.md`. Until the team switches to Spring Boot, Jenkins/GitHub Actions should use this mapping:

| Original pipeline step | FinWise implementation (current) |
|------------------------|----------------------------------|
| Maven → Spring Boot JAR | `npm ci`, `npm test`, optional `npm run build` in `backend/` |
| JUnit (Java) | Jest or Vitest in `backend/` and `frontend/` |
| Pytest (Python) | `pytest` in `ai-engine/` |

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