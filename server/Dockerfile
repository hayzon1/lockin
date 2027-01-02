# Stage 1: Build Spring Boot JAR with Maven & JDK 17
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /app

COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Lightweight JRE 17 runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080
# Flags for a small, slow free instance: faster start, one GC thread, and a heap that fits in 512 MB.
ENV JAVA_OPTS="-XX:TieredStopAtLevel=1 -XX:+UseSerialGC -XX:MaxRAMPercentage=70 -XX:MaxMetaspaceSize=160m -Xss512k -Dspring.jmx.enabled=false"
# SERVER_ADDRESS=:: listens on IPv4 and IPv6, which Railway's private network may need.
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-8080} -Dserver.address=${SERVER_ADDRESS:-0.0.0.0} -jar /app/app.jar"]
