// FinWise AI pipeline. Jenkins agent needs Docker (see docker/jenkins).
// Inside the Jenkins container the repo is mounted at /finwise.

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    parameters {
        booleanParam(name: 'PUSH_IMAGES', defaultValue: false, description: 'Push images (needs dockerhub-creds)')
        string(name: 'IMAGE_REGISTRY', defaultValue: 'docker.io/finwise', description: 'Registry prefix')
    }

    environment {
        REPO = "${fileExists('/finwise/Jenkinsfile') ? '/finwise' : '.'}"
        IMAGE_TAG = "${env.BUILD_NUMBER ?: 'local'}"
    }

    stages {
        stage('Frontend') {
            steps {
                dir(env.REPO) {
                    sh 'docker build --target test -t finwise-frontend:test ./frontend'
                }
            }
        }

        stage('Backend') {
            steps {
                dir(env.REPO) {
                    sh 'docker build --target test -t finwise-backend:test ./backend'
                }
            }
        }

        stage('AI Engine') {
            steps {
                dir(env.REPO) {
                    sh 'docker build --target test -t finwise-ai:test ./ai-engine'
                }
            }
        }

        stage('Docker images') {
            steps {
                dir(env.REPO) {
                    sh 'docker compose -f docker/docker-compose.yml build'
                }
            }
        }

        stage('Start stack') {
            steps {
                dir(env.REPO) {
                    sh 'docker compose -f docker/docker-compose.yml up -d --wait'
                }
            }
        }

        stage('Smoke') {
            steps {
                sh '''
                    if curl -fsS http://localhost:3000/ -o /dev/null 2>/dev/null; then
                      HOST=localhost
                    else
                      HOST=host.docker.internal
                    fi
                    curl -fsS "http://${HOST}:3000/" -o /dev/null
                    curl -fsS "http://${HOST}:4000/api/v1/health"
                    echo
                    curl -fsS "http://${HOST}:8000/health"
                    echo
                '''
            }
        }

        stage('Push Docker Images') {
            when { expression { return params.PUSH_IMAGES } }
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-creds',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh '''
                        echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
                        docker tag finwise-frontend:local ${IMAGE_REGISTRY}/finwise-frontend:${IMAGE_TAG}
                        docker tag finwise-backend:local ${IMAGE_REGISTRY}/finwise-backend:${IMAGE_TAG}
                        docker tag finwise-ai:local ${IMAGE_REGISTRY}/finwise-ai:${IMAGE_TAG}
                        docker push ${IMAGE_REGISTRY}/finwise-frontend:${IMAGE_TAG}
                        docker push ${IMAGE_REGISTRY}/finwise-backend:${IMAGE_TAG}
                        docker push ${IMAGE_REGISTRY}/finwise-ai:${IMAGE_TAG}
                    '''
                }
            }
        }
    }

    post {
        success { echo 'FinWise pipeline succeeded.' }
        failure { echo 'FinWise pipeline failed. Check the stage logs.' }
    }
}
