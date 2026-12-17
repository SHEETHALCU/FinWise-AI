FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
COPY src src
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw \
    && ./mvnw -B -DskipTests package

FROM build AS test
RUN ./mvnw -B verify

FROM eclipse-temurin:21-jre-jammy AS runtime
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/target/backend-*.jar app.jar
EXPOSE 4000
ENV MONGODB_URI=mongodb://mongo:27017/finwise
ENTRYPOINT ["java", "-jar", "app.jar"]
