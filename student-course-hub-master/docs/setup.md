# Installation & Setup Guide

This guide provides step-by-step instructions for running **Student Course Hub** locally or in a containerized environment.

---

## System Requirements

| Component | Prerequisite | Recommended Version |
| :--- | :--- | :--- |
| **Java Development Kit (JDK)** | Java 17+ | OpenJDK 17 or Eclipse Temurin 17 |
| **Node.js** | Node 18+ | Node.js v20 LTS / v22 |
| **Package Manager** | npm 9+ | Included with Node.js |
| **Database** | MySQL 8.0+ | MySQL Community Server 8.0 |

---

## 1. Environment Configuration

Copy `.env.example` at the repository root to create your local `.env` configuration file:

```bash
cp .env.example .env
```

### `.env` File Options

```env
# Backend Service Configuration
PORT=8081

# Database Settings
DB_URL=jdbc:mysql://localhost:3306/smartcoursehub_db?createDatabaseIfNotExist=true
DB_USERNAME=root
DB_PASSWORD=your_secure_mysql_password
JPA_DDL_AUTO=update

# JWT Security Credentials
JWT_SECRET=mySecretKeyForJWTTokenGenerationMustBeAtLeast256BitsLongForHS256Algorithm
JWT_EXPIRATION=86400000

# Frontend Configuration
REACT_APP_API_BASE_URL=http://localhost:8081
```

---

## 2. Database Initialization

Ensure MySQL server is active on port `3306`. Create the database manually if auto-creation is disabled:

```sql
CREATE DATABASE IF NOT EXISTS smartcoursehub_db;
```

---

## 3. Starting the Backend Server

Navigate to the `/server` directory and launch using the Maven wrapper:

```bash
cd server

# Build executable JAR artifact
./mvnw clean package

# Launch Spring Boot application
./mvnw spring-boot:run
```

The REST API will initialize on `http://localhost:8081`.  
> *Note:* On first startup, `DataInitializer` automatically seeds default admin credentials (`admin@smartcoursehub.com` / `admin123`) and initial course catalog data from `Courses_Processed.csv`.

---

## 4. Starting the Frontend Client

Navigate to the `/client` directory, install node dependencies, and start the React development server:

```bash
cd client

# Install NPM packages
npm install

# Start local dev server
npm start
```

The client SPA will open automatically at `http://localhost:3000`.

---

## 5. Running Without MySQL (`local` profile, Milestone 4)

The `local` Spring profile (`server/src/main/resources/application-local.properties`) uses an embedded
in-memory H2 database in MySQL compatibility mode. Use it when MySQL 8 is not installed.

| Variable | Value |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `local` |
| `JWT_SECRET` | random string, 32+ characters |
| `DB_*` | not needed |

Everything is recreated at startup; nothing is persisted. Production and normal development keep using MySQL.

**Known Windows issue:** on some Windows builds the JDK fails with `Unable to establish loopback connection`
when starting Tomcat. Start Java with `-Djdk.net.unixdomain.tmpdir=<short existing folder>` to fix it.

**Supported runtimes verified in Milestone 4:** Java 21 runtime (Java 17 bytecode), Node 25 / npm 11,
Chrome (current) at 360, 390, 768, 1024 and 1440 px. A Java 17 runtime was not available and remains untested.

---

## 6. Milestone 5 Notes
- The waiting-list table `waitlist_entries` is created automatically by Hibernate (`spring.jpa.hibernate.ddl-auto=update`) the first time the new version starts against MySQL; existing data is not changed.
- `APP_CORS_ALLOWED_ORIGINS` (comma-separated, default `http://localhost:3000`) allows the website to be served from another address, e.g. a test copy on `http://localhost:3100` with the backend on `PORT=8091` and the website built with `REACT_APP_API_BASE_URL=http://localhost:8091`.
- If you keep a browser signed in while restarting the backend with a different `JWT_SECRET`, sign out and in again: old tokens are no longer valid and pages show "Could not load ...".

## Verification & Health Check

Confirm system operation by visiting:
- Backend Health Endpoint: `http://localhost:8081/actuator/health`
- Frontend Web App: `http://localhost:3000/login`
