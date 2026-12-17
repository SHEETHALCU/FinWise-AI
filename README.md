# FinWise-AI

Intelligent Personal Finance & Subscription Management Platform

1. Project Overview

FinWise AI is an AI-powered personal finance management platform designed to help individuals understand, manage and optimize their financial activities.

The platform combines intelligent subscription detection with an AI-based financial assistant to help users identify unnecessary recurring expenses, manage their budgets, track debts and achieve their financial goals.

2. Problem Statement

Many individuals struggle to manage their personal finances due to:

Forgotten or unused subscriptions that result in unnecessary expenses.

Duplicate subscriptions across different services.

Difficulty tracking income and expenses.

Poor budgeting and financial planning.

Lack of personalized financial guidance.

Existing financial management solutions may not provide all these capabilities together in one intelligent platform.

3. Proposed Solution

FinWise AI provides a unified platform with two major components:

A. Intelligent Subscription Management

Detect recurring subscriptions from available transaction data.

Identify forgotten and potentially unused subscriptions.

Detect duplicate subscription payments.

Track subscription costs and renewal dates.

Provide alerts about upcoming payments and unnecessary expenses.

B. AI-Powered Financial Assistant

Analyse user income and expenses.

Generate personalized budgeting recommendations.

Help users monitor debts and savings.

Provide financial goal planning.

Offer financial education and spending insights.

4. Key Features

Subscription Intelligence: Identifies recurring, forgotten and duplicate subscriptions.

Expense Analysis: Categorizes and analyses user spending patterns.

Smart Budgeting: Suggests personalized budgets based on income and expenses.

Debt Management: Helps users understand and monitor their debts.

Financial Goal Tracking: Helps users plan savings and monitor financial goals.

AI Financial Assistant: Provides personalized financial insights and educational guidance.

Smart Notifications: Alerts users about upcoming subscription renewals and important financial activities.

## Run the demo (website)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**. Uses **mock data** by default (no backend required). Full status: [docs/PROJECT-STATUS.md](docs/PROJECT-STATUS.md).

Docker (Mongo + backend + AI + frontend):

```powershell
docker compose -f docker/docker-compose.yml up -d --build
```

Details: [docker/README.md](docker/README.md).

## Documentation for contributors

The repo is set up for **four parallel workstreams** (frontend, backend, AI engine, database) that merge into one product.

| Resource | Link |
|----------|------|
| Documentation index | [docs/README.md](docs/README.md) |
| **Project architecture** (modules, data flow, repo layout) | [docs/project-architecture.md](docs/project-architecture.md) |
| Integration & API contracts | [docs/integration-guide.md](docs/integration-guide.md) |
| Development phases (unchanged plan) | [docs/development-plan.md](docs/development-plan.md) |
| Team task allocation | [docs/task-allocation.md](docs/task-allocation.md) |
| CI/CD (Jenkins, Docker, Kubernetes) | [docs/ci-cd-pipeline.md](docs/ci-cd-pipeline.md) |
| Technology alignment (Spring Boot + MongoDB) | [docs/technology-alignment.md](docs/technology-alignment.md) |
| **Current completion & run instructions** | [docs/PROJECT-STATUS.md](docs/PROJECT-STATUS.md) |
| Contributing (branches & PRs) | [Contribution.md](Contribution.md) |

**Module stubs:** [frontend/](frontend/), [backend/](backend/), [ai-engine/](ai-engine/), [database/](database/), [docker/](docker/).
