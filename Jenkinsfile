// FinWise AI – Declarative Jenkins CI/CD Pipeline
// Covers Frontend (React/Vite), Backend (Spring Boot), AI Engine (FastAPI/Pytest),
// Database checks, Docker image builds, optional Registry push, and Kubernetes deploy.

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    parameters {
        booleanParam(
            name: 'PUSH_IMAGES',
            defaultValue: false,
            description: 'Push built Docker images to registry (requires dockerhub-creds)'
        )
        booleanParam(
            name: 'DEPLOY_K8S',
            defaultValue: false,
            description: 'Deploy to Kubernetes cluster (requires kubeconfig-creds and k8s/ manifests)'
        )
        string(
            name: 'IMAGE_REGISTRY',
            defaultValue: 'docker.io/finwise',
            description: 'Container registry prefix for tagged images'
        )
    }

    environment {
        IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_COMMIT ? env.GIT_COMMIT.take(7) : 'local'}"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build & Test All Modules') {
            parallel {
                stage('Frontend (React + Vite)') {
                    steps {
                        dir('frontend') {
                            sh '''
                                npm ci
                                npm test -- --run
                                npm run build
                            '''
                        }
                    }
                }

                stage('Backend (Java 21 + Spring Boot)') {
                    steps {
                        dir('backend') {
                            sh '''
                                chmod +x mvnw
                                ./mvnw -B verify
                                ./mvnw -B package -DskipTests
                            '''
                        }
                    }
                    post {
                        always {
                            junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*.xml'
                        }
                    }
                }

                stage('AI Engine (Python + FastAPI)') {
                    steps {
                        dir('ai-engine') {
                            sh '''
                                python3 -m venv .venv
                                . .venv/bin/activate
                                pip install --upgrade pip
                                pip install -r requirements.txt
                                python -m pytest -q
                            '''
                        }
                    }
                }

                stage('Database Checks') {
                    steps {
                        sh '''
                            test -f database/README.md
                            test -f database/indexes/create-indexes.mongodb.js
                            test -f database/seeds/seed-finwise.mongodb.js
                        '''
                    }
                }
            }
        }

        stage('Docker Build') {
            steps {
                sh '''
                    docker compose -f docker/docker-compose.yml build
                    docker tag finwise-frontend:latest ${IMAGE_REGISTRY}/finwise-frontend:${IMAGE_TAG}
                    docker tag finwise-backend:latest ${IMAGE_REGISTRY}/finwise-backend:${IMAGE_TAG}
                    docker tag finwise-ai:latest ${IMAGE_REGISTRY}/finwise-ai:${IMAGE_TAG}
                '''
            }
        }

        stage('Push Docker Images') {
            when {
                expression { return params.PUSH_IMAGES }
            }
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-creds',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh '''
                        echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                        docker push ${IMAGE_REGISTRY}/finwise-frontend:${IMAGE_TAG}
                        docker push ${IMAGE_REGISTRY}/finwise-backend:${IMAGE_TAG}
                        docker push ${IMAGE_REGISTRY}/finwise-ai:${IMAGE_TAG}
                    '''
                }
            }
        }

        stage('Deploy to Kubernetes') {
            when {
                expression { return params.DEPLOY_K8S }
            }
            steps {
                withCredentials([file(credentialsId: 'kubeconfig-creds', variable: 'KUBECONFIG')]) {
                    sh '''
                        if [ -d k8s ]; then
                            kubectl apply -f k8s/
                        else
                            echo "No k8s/ manifests directory found yet; skipping kubectl apply."
                        fi
                    '''
                }
            }
        }
    }

    post {
        success {
            echo "FinWise AI pipeline succeeded for tag ${IMAGE_TAG}."
        }
        failure {
            echo "FinWise AI pipeline failed. Check stage logs above."
        }
        always {
            cleanWs(deleteDirs: true, notFailBuild: true)
        }
    }
}
