// FinWise AI pipeline. The agent needs Docker (see docker/jenkins).
// Stages match the GitHub Actions workflow ".github/workflows/ci.yml".

pipeline {
    agent any

    environment {
        REPO = "${fileExists('/finwise') ? '/finwise' : '.'}"
    }

    options {
        timestamps()
        disableConcurrentBuilds()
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
    }
}
