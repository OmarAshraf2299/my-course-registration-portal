# Installation & Setup Guide (final, Milestone 6)

How to install, configure and run **SmartCourseHub** (Spring Boot API in `/server`, React website in `/client`).
Checked on Windows 11 in Milestone 6 with the commands below.

---

## 1. Requirements

| Component | Needed | Verified in M6 |
| :--- | :--- | :--- |
| JDK | 17 or newer (code is compiled for Java 17) | Java 21 runtime |
| Node.js + npm | Node 18+ | Node 25 / npm 11 |
| Database | MySQL 8.0 **or** nothing (built-in `local` profile, section 5) | MySQL 8.0 (MySQL80 service) and H2 |
| Browser | Current Chrome, Edge or Firefox | Chrome, 390 / 768 / 1440 px |

A Java 17 runtime was not available on the test machines, so it is supported by the build target but not tested.

---

## 2. Settings (environment variables)

The backend reads its settings from **environment variables** (see `server/src/main/resources/application.properties`).
It does **not** read a `.env` file: `.env.example` only lists the names and example values. Set them in the shell,
in your IDE run configuration (section 4) or in your hosting platform.

| Variable | Required | Default | Meaning |
| --- | --- | --- | --- |
| `DB_PASSWORD` | yes (MySQL) | - | MySQL password |
| `JWT_SECRET` | **yes** | - | Secret for signing logins, at least 32 characters. Keep it the same between restarts, otherwise everyone is signed out |
| `DB_URL` | no | `jdbc:mysql://localhost:3306/smartcoursehub_db?createDatabaseIfNotExist=true` | Database address |
| `DB_USERNAME` | no | `root` | MySQL user |
| `PORT` | no | `8081` | Backend port |
| `JWT_EXPIRATION` | no | `86400000` (24 h) | Login lifetime in ms |
| `JPA_DDL_AUTO` | no | `update` | Hibernate schema mode |
| `APP_CORS_ALLOWED_ORIGINS` | no | `http://localhost:3000` | Website address(es) allowed to call the API, comma-separated |
| `SPRING_PROFILES_ACTIVE` | no | - | `local` = built-in H2 database instead of MySQL |
| `REACT_APP_API_BASE_URL` | website only | `http://localhost:8081` | Backend address used when the website is **built** |

Never commit real passwords or secrets to the repository.

---

## 3. Run with MySQL from a terminal

```powershell
# backend (window 1)
cd server
$env:DB_PASSWORD = "<your MySQL password>"
$env:JWT_SECRET  = "<any text of 32 or more characters>"
.\mvnw.cmd spring-boot:run
```
On first start the database `smartcoursehub_db` is created, the admin account
(`admin@smartcoursehub.com` / `admin123`) and the course catalogue (`Courses_Processed.csv`) are seeded, and the
seeded instructors get the password `password123`. Change these passwords in any shared installation.

```powershell
# website (window 2)
cd client
npm install
npm start
```
The website opens at `http://localhost:3000`.

---

## 4. Run the backend from IntelliJ IDEA

1. **File > Open** the `server` folder and trust the project; Maven loads automatically.
2. **Run > Edit Configurations** > `SmartCourseHubApplication`.
3. **Modify options**: tick **Add VM options** and **Environment variables**.
4. Environment variables: `DB_PASSWORD=<password>;JWT_SECRET=<32+ characters>`. Leave **Active profiles** empty for MySQL.
5. Leave **Store as project file** unticked so the password stays out of Git.
6. Run. Success looks like `Tomcat started on port 8081` and `Started SmartCourseHubApplication`.
7. Start the website from the IntelliJ terminal with `cd ..\client` and `npm start`.

---

## 5. Run without MySQL (`local` profile)

```powershell
cd server
$env:SPRING_PROFILES_ACTIVE = "local"
$env:JWT_SECRET = "<any text of 32 or more characters>"
.\mvnw.cmd spring-boot:run
```
Uses an in-memory H2 database (MySQL mode). Everything is recreated at each start and nothing is saved. Good for
demonstrations and grading; not for real data.

---

## 6. Build for delivery

From the repository folder:
```powershell
cd server; .\mvnw.cmd clean package; cd ..     # -> server\target\smart-course-hub-0.0.1-SNAPSHOT.jar
cd client; npm run build; cd ..                # -> client\build (set REACT_APP_API_BASE_URL before building)
java -jar server\target\smart-course-hub-0.0.1-SNAPSHOT.jar
```
Serve `client\build` with any static web server that sends unknown paths to `index.html`.

---

## 7. Upgrading an existing MySQL database

Hibernate (`ddl-auto=update`) adds new tables and columns at start-up; existing rows are kept.
- Milestone 5 added the table `waitlist_entries`.
- Milestone 6 adds no tables. After upgrading, users who were signed in must sign in once more only if `JWT_SECRET` changed.

---

## 8. Checking that it works

- `http://localhost:3000/login` shows the Sign In page, and the admin account can sign in.
- API check without the website: `POST http://localhost:8081/api/auth/login` with
  `{"email":"admin@smartcoursehub.com","password":"admin123"}` returns `200` and a token.
- `/actuator/health` needs a signed-in user (it answers `403` without a token); use the login check above instead.

---

## 9. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Unable to establish loopback connection` when Tomcat starts (Windows) | JDK/Windows socket issue on some builds | Add VM option `-Djdk.net.unixdomain.tmpdir=C:\Users\<you>\uds` (an existing short folder) |
| `Access denied for user 'root'@'localhost'` | Wrong `DB_PASSWORD` | Correct the variable |
| `Communications link failure` | MySQL is not running | Start the **MySQL80** service |
| `Port 8081 was already in use` | Another copy is running | Stop it (red square in IntelliJ) |
| `Something is already running on port 3000` | Another website copy is running | Answer `n`, stop the other copy, run `npm start` again |
| Sign In page says "Your session is no longer valid. Please sign in again." | Your login was refused by the server: account disabled, deleted or role changed, login expired, or `JWT_SECRET` changed (Milestone 6) | Sign in again; if your account was disabled, contact the administrator |
| Website shows CORS errors in the browser console | Website served from an address not in `APP_CORS_ALLOWED_ORIGINS` | Add that address to the variable |

---

## 10. Running the tests

See [`testing.md`](testing.md): backend suite (`.\mvnw.cmd test`), website suite (`npm test`) and the documented
browser regression suite from Milestone 6.
