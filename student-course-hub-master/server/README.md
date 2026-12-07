# Student Course Hub - Backend Service

The core REST API backend service for **Student Course Hub**, built with Java 17, Spring Boot 3.4.1, Spring Security (JWT), and Spring Data JPA with MySQL.

## Features
- **Stateless JWT Security:** Token authentication and role-based endpoint security (`ADMIN`, `INSTRUCTOR`, `STUDENT`).
- **Relational Domain Services:** Entities and repositories for Users, Courses, Sections, Enrollments, Attendance, Assignments, and Submissions.
- **Auto Data Seeding:** Automatic ingestion of initial course catalog data from `Courses_Processed.csv`.

## Local Setup

### 1. Prerequisites
- Java 17+ JDK
- MySQL 8.0+ running on port 3306 with database `smartcoursehub_db`

### 2. Environment Configuration
Copy root `.env.example` or set environment variables:
```bash
export DB_URL="jdbc:mysql://localhost:3306/smartcoursehub_db?createDatabaseIfNotExist=true"
export DB_USERNAME="root"
export DB_PASSWORD="your_password"
```

### 3. Build & Run
```bash
./mvnw clean package
./mvnw spring-boot:run
```
The REST API server will start on `http://localhost:8081`.

### Windows PowerShell: connect to your MySQL database

From the `server` directory, set these variables in the same terminal that starts the backend:

```powershell
$env:DB_URL = 'jdbc:mysql://localhost:3306/smartcoursehub_db?createDatabaseIfNotExist=true'
$env:DB_USERNAME = 'root'
$dbCredential = Get-Credential -UserName $env:DB_USERNAME -Message 'Enter your MySQL password'
$env:DB_PASSWORD = $dbCredential.GetNetworkCredential().Password
.\mvnw.cmd spring-boot:run
```

Use your database's host, port, name, and username. Spring Boot does not automatically load the root `.env` file; the file is a template for environment variables. The default `JPA_DDL_AUTO=update` can update tables, and the application seeds initial data at startup, so use a development database.

In another terminal, from `client`, run:

```powershell
Copy-Item .env.example .env.local
npm start
```

The frontend URL setting is `REACT_APP_API_BASE_URL=http://localhost:8081` (without `/api`, which API methods already include). Restart React after changing it. Open `http://localhost:3000` and log in as an instructor to view section data.

Data flows from `SectionDetailPage.js` through Axios and the Spring controllers/services to the MySQL repositories. `SectionDetailPage.test.js` mocks the API for unit tests and does not connect to MySQL.
