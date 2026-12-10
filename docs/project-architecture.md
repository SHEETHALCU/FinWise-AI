Step-by-step pipeline explanation

    Source Code Management – Git and GitHub

    Developers write code for the React frontend, Spring Boot backend and Python ML services. They commit and push changes to GitHub.

    Pipeline Trigger – Jenkins

    A GitHub webhook automatically notifies Jenkins whenever new code is pushed. Jenkins starts the CI/CD pipeline.

    Build Automation – Maven

    Maven compiles the Java Spring Boot application, resolves project dependencies and generates the executable JAR file.

    Automated Testing

    Jenkins executes automated tests to verify application functionality. JUnit is used for Java testing and Pytest for Python testing.

    Containerization – Docker

    Docker packages the frontend, backend and ML services into separate container images.

    Image Storage – Docker Hub

    Successfully built Docker images are pushed to Docker Hub for centralized storage and retrieval.

    Deployment – Kubernetes

    Kubernetes pulls the container images and deploys the application. It manages replicas, service availability and scaling.

    Monitoring – Prometheus

    Prometheus continuously collects application performance, CPU, memory and availability metrics.

    Visualization – Grafana

    Grafana displays the collected metrics through dashboards and provides alerts when application performance or availability degrades.
