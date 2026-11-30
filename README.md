# MediSlot — Clinic Appointment & Prescription System

A full-stack clinic appointment platform where **patients** find verified doctors and book consultation slots, **doctors** publish availability and issue digital prescriptions, and **admins** verify doctors and monitor the platform.

Built for the **Web Development 3 Capstone Project** using **React + Node/Express + PostgreSQL**.

**Submitted by:** Deep Saha  
**Roll No.:** 2501010058  
**Section:** C

![Home page](docs/screenshots/01-home.png)

---

## Table of Contents

- [A. Problem Statement](#a-problem-statement)
- [B. Solution & Technology Stack](#b-solution--technology-stack)
- [C. How to Run the Application](#c-how-to-run-the-application)
- [D. Actors / User Roles](#d-actors--user-roles)
- [E. Actor-Wise API Documentation](#e-actor-wise-api-documentation)
- [Business Rules & Data Integrity](#business-rules--data-integrity)
- [Project Structure](#project-structure)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Known Limitations & Future Scope](#known-limitations--future-scope)
- [Team & Contributions](#team--contributions)

---

## A. Problem Statement

### The problem

Small and mid-sized clinics still run on phone calls, WhatsApp messages and paper registers. A patient who needs to see a specialist has to:

1. Call the clinic and hope somebody picks up.
2. Ask what times are free — the receptionist reads from a paper diary.
3. Travel to the clinic and wait, often for hours, because three patients were given the same slot.
4. Keep a paper prescription that is easily lost, and cannot be shown to another doctor later.

On the clinic side, a doctor has no single view of their day, no reliable record of which consultations actually happened, and no way to prevent double bookings. Reception staff spend most of their day repeating the same scheduling conversation instead of helping patients.

### Who this is for (target users)

| User | Real-world scenario |
| --- | --- |
| **Patient** — working professionals, parents, elderly patients | Wants to find a suitable doctor, see genuine availability and book without phone calls. Needs the prescription later without carrying paper. |
| **Doctor** — independent practitioners and specialists | Wants to publish consultation hours once and let the system fill them, without double bookings, and record prescriptions quickly. |
| **Clinic administrator** | Needs to keep the doctor directory trustworthy (only genuine, qualified doctors listed), handle abusive or inactive accounts, and see how the clinic is performing. |

### Why it is needed

- **Double booking is a data problem, not a discipline problem.** Two patients clicking the same 10:30 slot at the same moment must not both succeed. That requires an atomic claim at the database level, which paper diaries and spreadsheets cannot provide.
- **Trust needs verification.** Patients have no way to tell a genuine specialist from an unverified listing. An approval workflow with an explicit admin decision fixes that.
- **Records should outlive paper.** A digital prescription tied to a completed consultation is available months later, from any device.
- **Small clinics cannot afford enterprise software.** This project demonstrates that an open-source stack can deliver the core workflow end to end.

---

## B. Solution & Technology Stack

### The solution

MediSlot is a role-based web application that replaces the phone-and-diary workflow with three connected experiences:

- A **public doctor directory** with search, filters and real patient ratings.
- A **slot-based booking engine** where every consultation time is a first-class database record that can be claimed exactly once.
- **Role-specific dashboards** for patients, doctors and administrators.

### Features implemented

**Public / guest**

- Browse verified doctors with search by name, speciality or clinic
- Filter by speciality, maximum fee and minimum rating; sort by rating, fee, experience or name
- Paginated doctor listing (server-side pagination)
- Doctor profile with qualification, experience, clinic, bio and live availability count
- Available consultation slots grouped by day
- Patient reviews with average rating

**Patient**

- Register / login (JWT), edit profile, upload profile photo, change password
- Book an available slot with an optional "reason for visit"
- View upcoming and past appointments, filter by status
- Cancel an appointment (releases the slot back to other patients)
- View digital prescriptions with medicine, dosage, frequency and duration
- Rate and review a doctor after a completed consultation

**Doctor**

- Register with professional details; profile stays hidden until approved by an admin
- Edit professional profile (speciality, qualification, fee, clinic, bio)
- Publish slots one at a time, or generate a whole date range with a daily time window (weekend skipping supported)
- Block / reopen / delete unbooked slots
- View and filter appointments; confirm, complete, cancel or mark "no show"
- Write a digital prescription (diagnosis, multiple medicines, advice, follow-up date)
- Dashboard with today's schedule, pending requests, patient count, earnings and rating

**Admin**

- Platform dashboard: users, doctors, pending approvals, revenue, 7-day appointment trend, status breakdown, top-rated doctors, doctors per speciality
- Verify or revoke a doctor's public listing
- Search and filter all users by role
- Activate / deactivate accounts (soft delete — medical history is preserved)

**Engineering / cross-cutting**

- JWT authentication with role-based access control (RBAC) enforced **server-side on every request**
- Password hashing with bcrypt; login rate limiting; Helmet security headers; CORS allow-list
- Request validation with Zod, returned as field-level error messages
- Central error handler translating Prisma errors into correct HTTP status codes
- Consistent JSON response envelope across all 38 endpoints
- Atomic slot booking (no double booking under concurrency)
- Image upload with MIME-type and size validation (Multer)
- Database migrations + deterministic seed script with realistic demo data
- 82-check API test suite

### Technology stack

| Layer | Technology | Version | Why it is used |
| --- | --- | --- | --- |
| Frontend UI | **React** | 18.3 | Component-based UI; state and reuse across role dashboards |
| Build tool | **Vite** | 6.x | Fast dev server, HMR, proxy to the API, optimised production build |
| Routing | **React Router** | 6.x | Client-side routing with role-guarded route components |
| HTTP client | **Axios** | 1.7 | Interceptors attach the JWT and handle 401 globally |
| Styling | **Plain CSS** (design tokens) | — | No build-time dependency; a single stylesheet with CSS variables |
| Backend runtime | **Node.js** | 20 (>= 18) | Non-blockng JavaScript server |
| API framework | **Express** | 4.21 | Minimal, explicit routing and middleware pipeline |
| Database | **PostgreSQL** | 17 (>= 13) | Relational integrity for users → doctors → slots → appointments |
| ORM | **Prisma** | 5.22 | Typed queries, schema migrations, transactions |
| Auth | **jsonwebtoken + bcryptjs** | 9.x / 2.4 | Stateless JWT auth; salted password hashes |
| Validation | **Zod** | 3.23 | One schema per endpoint; coerces and sanitises input |
| File upload | **Multer** | 2.x | Profile photo upload with type/size limits |
| Security | **Helmet, express-rate-limit, cors** | — | Headers, brute-force protection, origin allow-list |
| Logging | **Morgan** | 1.10 | Request logs in dev and combined format in production |
| API tests | **Node test runner + fetch** | — | Zero-dependency end-to-end suite against a running API |

### How the stack solves the problem

1. **Finding a doctor** — PostgreSQL holds doctor profiles with a `is_verified` flag and cached rating aggregates; Express exposes a filtered, paginated, sorted search endpoint; React renders filters that only re-query on submit.
2. **No double bookings** — Each consultation time is a `Slot` row. Booking runs inside a Prisma transaction that first checks the slot is `AVAILABLE`, then performs a *conditional* `UPDATE ... WHERE status = 'AVAILABLE'`. The second concurrent request updates 0 rows and receives HTTP 409. This is enforced by the database, not by UI timing.
3. **Trustworthy directory** — A doctor registration creates a profile with `isVerified = false`. Public queries filter on `isVerified = true AND user.isActive = true`, so an unapproved or deactivated doctor is invisible until an admin acts.
4. **Reliable records** — A `Prescription` is a one-to-one child of an `Appointment` with a unique constraint, so a consultation can be prescribed exactly once. Prescriptions and reviews are only creatable by the owning doctor/patient, checked server-side.
5. **Security** — Passwords are never stored in plain text; every protected request re-loads the user from the database, so deactivating an account takes effect immediately instead of when the token expires.
6. **Maintainability** — Routes → controllers → Prisma, with validators and a single error handler. Each layer has one job, which is what makes the 38 endpoints consistent.

### Architecture

```
┌──────────────────────────┐        ┌───────────────────────────┐        ┌──────────────────┐
│  React SPA (Vite)        │  HTTP  │  Express REST API         │ Prisma │  PostgreSQL      │
│  :5173                   │ ─────► │  :4000                    │ ─────► │  :5432           │
│                          │  /api  │                           │        │                  │
│  Pages per role          │        │  routes → controllers     │        │  users           │
│  Auth context (JWT)      │        │  auth / RBAC middleware   │        │  doctor_profiles │
│  Axios interceptors      │        │  Zod validation           │        │  slots           │
│                          │        │  central error handler    │        │  appointments    │
└──────────────────────────┘        └───────────────────────────┘        │  prescriptions   │
                                                                          │  reviews         │
                                                                          └──────────────────┘
```

### Data model

```
User (role: PATIENT | DOCTOR | ADMIN)
 │  id, name, email(unique), passwordHash, phone, avatarUrl, isActive
 │
 ├──1:1── DoctorProfile  ── specialization, qualification, experienceYears,
 │        (only DOCTOR)      consultationFee, clinicName, clinicAddress,
 │                           isVerified, ratingAvg, ratingCount
 │              │
 │              ├──1:N── Slot ── startsAt, endsAt, status(AVAILABLE|BOOKED|BLOCKED)
 │              │         │        unique(doctorId, startsAt)
 │              │         └──1:N── Appointment  ── status, reason, doctorNotes, fee
 │              │                     │
 │              │                     ├──1:1── Prescription ── diagnosis, medicines(JSON),
 │              │                     │                       advice, followUpDate
 │              │                     └──1:1── Review      ── rating(1-5), comment
 │              │
 └──1:N── Appointment (as patient)
```

---

## C. How to Run the Application

### Prerequisites

| Requirement | Minimum | Check with |
| --- | --- | --- |
| Node.js | 18 (20 LTS recommended) | `node -v` |
| npm | 9 | `npm -v` |
| PostgreSQL | 13 (17 tested) | `psql --version` |
| Git | any recent | `git --version` |

Optional: Docker, if you prefer to run PostgreSQL in a container instead of installing it.

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/medislot.git
cd medislot
```

### 2. Set up the database

Pick **one** of the two options.

**Option A — local PostgreSQL (recommended)**

```bash
# Open a psql shell as a superuser
sudo -u postgres psql
```

```sql
CREATE ROLE medislot WITH LOGIN PASSWORD 'medislot123' CREATEDB;
CREATE DATABASE medislot OWNER medislot;
\q
```

**Option B — Docker**

```bash
docker compose up -d db
```

This starts PostgreSQL 17 on `localhost:5432` with the same credentials used below, plus an optional Adminer UI at <http://localhost:8080> (server: `db`, username/password/database: all `medislot`).

### 3. Configure environment variables

```bash
cd backend
cp .env.example .env
```

Then edit `backend/.env`:

| Variable | Purpose | Example |
| --- | --- | --- |
| `PORT` | API port | `4000` |
| `NODE_ENV` | Environment | `development` |
| `CLIENT_ORIGIN` | Comma-separated allowed browser origins (CORS) | `http://localhost:5173` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://medislot:medislot123@127.0.0.1:5432/medislot?schema=public` |
| `JWT_SECRET` | Signing key for tokens (**change this**) | output of `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost | `10` |
| `AUTH_RATE_LIMIT_MAX` | Login/registration attempts allowed per IP per 15 minutes | `50` |

The frontend needs no configuration by default: it calls `/api` on its own origin and Vite proxies that to the API. Only set `VITE_API_BASE_URL` (see `frontend/.env.example`) if the API is deployed on a different domain.

### 4. Install dependencies

```bash
# from the repository root
cd backend && npm install
cd ../frontend && npm install
cd ..
```

### 5. Create tables and load demo data

```bash
cd backend
npx prisma generate          # generate the typed Prisma client
npx prisma migrate deploy    # apply migrations to create all tables
npm run db:seed              # load demo users, doctors, slots, appointments
```

> Using `npm run prisma:migrate` (`prisma migrate dev`) instead is fine for active development; `migrate deploy` is the non-interactive form used above.

Verify the connection any time with:

```bash
npx prisma migrate status
```

### 6. Run the application

Two terminals are required (API and web dev server).

**Terminal 1 — API**

```bash
cd backend
npm run dev          # nodemon, auto-restarts on change
# or: npm start      # plain node
```

Expected output:

```
[db] connected to PostgreSQL
[api] MediSlot API listening on http://localhost:4000 (development)
```

**Terminal 2 — frontend**

```bash
cd frontend
npm run dev
```

Expected output:

```
➜  Local:   http://localhost:5173/
```

### 7. Access the application

| Service | URL |
| --- | --- |
| Web application | <http://localhost:5173> |
| REST API | <http://localhost:4000/api> |
| Health check | <http://localhost:4000/api/health> |
| Uploaded avatars | <http://localhost:4000/uploads/avatars/...> |

### 8. Demo accounts

Created by the seed script:

| Role | E-mail | Password |
| --- | --- | --- |
| Admin | `admin@medislot.test` | `Admin@123` |
| Patient | `rahul.patient@medislot.test` | `Patient@123` |
| Patient | `priya.patient@medislot.test` | `Patient@123` |
| Doctor | `ananya.rao@medislot.test` | `Doctor@123` |
| Doctor | `sneha.kapoor@medislot.test` | `Doctor@123` |

All six seeded doctors use `Doctor@123`. The login page also has one-click buttons that fill these credentials.

There is also **one deliberately unverified doctor** (`kabir.anand@medislot.test`) so the admin approval flow can be demonstrated: sign in as the admin, open **Doctors → Pending verification**, and approve him.

### 9. Suggested demo script (5 minutes)

1. **Guest** — browse `/doctors`, filter by speciality `Cardiology`, open a doctor, read the reviews.
2. **Patient** — log in as `rahul.patient@medislot.test`, book a slot, then cancel it from *My appointments* and show the slot becoming available again.
3. **Doctor** — log in as `ananya.rao@medislot.test`, confirm the new booking, mark it completed, write a prescription.
4. **Patient** — back as the patient, open the appointment and show the prescription, then submit a rating.
5. **Admin** — log in as admin, approve the pending doctor, and show them appearing in the public directory.

### 10. Useful commands

| Command | Where | Purpose |
| --- | --- | --- |
| `npm run dev` | `backend/` | Start the API with nodemon |
| `npm start` | `backend/` | Start the API without nodemon |
| `npm run db:seed` | `backend/` | Reload demo data (clears existing rows) |
| `npm run prisma:migrate` | `backend/` | Create/apply migrations in development |
| `npm run db:reset` | `backend/` | Drop, re-migrate and re-seed the database |
| `npm test` | `backend/` | Run the 82-check API suite (API must be running) |
| `npm run dev` | `frontend/` | Start Vite dev server |
| `npm run build` | `frontend/` | Production build into `frontend/dist` |
| `npm run preview` | `frontend/` | Serve the production build locally |

### Troubleshooting

| Symptom | Cause & fix |
| --- | --- |
| `Can't reach database server` | PostgreSQL is not running, or `DATABASE_URL` is wrong. Start it (`sudo service postgresql start`) and re-check the string. |
| `Missing required environment variable: DATABASE_URL` | `backend/.env` was not created. Run `cp .env.example .env`. |
| `Invalid e-mail or password` for a seeded account | The seed was never run, or the database was reset. Run `npm run db:seed`. |
| Frontend shows "Cannot reach the server" | The API is not running on port 4000, or it crashed. Check Terminal 1. |
| `EADDRINUSE` on 4000/5173 | Another process is using the port. Stop it, or change `PORT` in `.env` / `server.port` in `vite.config.js`. |
| Login succeeds but dashboard is empty | The account is a patient with no bookings yet; use the seeded patient accounts to see populated data. |
| Doctor profile invisible to patients | The profile is awaiting admin verification. Approve it from the admin dashboard. |

---

## D. Actors / User Roles

The system has **three authenticated actors** plus an **unauthenticated guest**.

### 1. Guest (unauthenticated visitor)

| Responsibility | Permissions |
| --- | --- |
| Discover the clinic and its doctors | View the landing page, doctor directory, doctor profiles, available slots and published reviews |
| Decide whether to register | Register as a patient or apply as a doctor |
| — | **Cannot** book, view any personal data, or see unverified doctors |

### 2. Patient

| Responsibility | Permissions |
| --- | --- |
| Book and manage own consultations | Create an appointment for an available slot; view own appointments; cancel own pending/confirmed appointment |
| Manage own account | Update name/phone/avatar; change password |
| Own medical records | View own prescriptions and appointment history |
| Give feedback | Review a doctor **once**, and **only** after the appointment is `COMPLETED` |
| — | **Cannot** confirm/complete appointments, write prescriptions, see other patients' data, access slot management or any admin endpoint |

### 3. Doctor

| Responsibility | Permissions |
| --- | --- |
| Manage availability | Create single slots, bulk-generate a schedule, block/unblock/delete own unbooked slots, list own slots |
| Run the consultation | Confirm pending bookings, mark appointments `COMPLETED` or `NO_SHOW`, cancel, add notes |
| Clinical records | Write one prescription per appointment belonging to them; view prescriptions they issued |
| Maintain profile | Edit own professional profile and avatar; view own statistics and rating |
| — | **Cannot** book appointments, prescribe for another doctor's consultation, verify themselves, manage users, or access another doctor's slots/appointments. A doctor must be **verified by an admin** before slot management is enabled and before patients can book them |

### 4. Administrator

| Responsibility | Permissions |
| --- | --- |
| Keep the directory trustworthy | List doctors (filter by verification status), approve or revoke verification |
| Manage accounts | List/search users by role, activate or deactivate accounts (soft delete) |
| Oversee the platform | View platform statistics, recent bookings, revenue, status breakdown, top doctors |
| — | **Cannot** change their own account status, and cannot log in on behalf of another user |

### Permission matrix

| Capability | Guest | Patient | Doctor | Admin |
| --- | :---: | :---: | :---: | :---: |
| Browse verified doctors & slots | ✅ | ✅ | ✅ | ✅ |
| Register / login | ✅ | ✅ | ✅ | — |
| Book a slot | ❌ | ✅ | ❌ | ❌ |
| Cancel own appointment | ❌ | ✅ | ✅ | ✅ |
| Confirm / complete appointment | ❌ | ❌ | ✅ | ✅ |
| Write prescription | ❌ | ❌ | ✅ (own) | ❌ |
| Manage consultation slots | ❌ | ❌ | ✅ | ❌ |
| Submit a review | ❌ | ✅ (own, completed) | ❌ | ❌ |
| Verify a doctor | ❌ | ❌ | ❌ | ✅ |
| Deactivate a user | ❌ | ❌ | ❌ | ✅ |
| Platform statistics | ❌ | ❌ | own only | ✅ |

---

## E. Actor-Wise API Documentation

### Conventions

| Item | Detail |
| --- | --- |
| Base URL | `http://localhost:4000/api` |
| Format | JSON (`Content-Type: application/json`), except avatar upload (`multipart/form-data`) |
| Auth | `Authorization: Bearer <token>` — token returned by `/auth/login` or `/auth/register` |
| Success envelope | `{ "success": true, "message": "...", "data": {...}, "meta": {...} }` |
| Error envelope | `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }` |
| Pagination | `?page=1&limit=10` (`limit` max 50) → `meta: { total, page, limit, totalPages, hasNextPage, hasPrevPage }` |
| Status codes | `200` OK · `201` Created · `400` Bad request · `401` Missing/invalid token · `403` Wrong role or not the owner · `404` Not found · `409` Conflict (duplicate / invalid state) · `413` File too large · `422` Validation failed · `429` Rate limited · `500` Server error |

---

### Actor: Guest (public)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Service health check |
| GET | `/doctors` | List verified doctors (search, filter, sort, paginate) |
| GET | `/doctors/specializations` | Distinct specialities for the filter dropdown |
| GET | `/doctors/:id` | Doctor profile with available slot count |
| GET | `/doctors/:id/slots` | Available future slots for a doctor |
| GET | `/doctors/:id/reviews` | Published reviews for a doctor |
| POST | `/auth/register` | Register as patient or doctor |
| POST | `/auth/login` | Obtain a JWT |

**Authentication:** none required.

**Query parameters for `GET /doctors`**

| Param | Type | Description |
| --- | --- | --- |
| `q` | string | Matches doctor name, speciality, clinic or bio (case-insensitive) |
| `specialization` | string | Exact speciality (case-insensitive) |
| `minFee` / `maxFee` | integer | Consultation fee range |
| `minRating` | number | Minimum average rating (0–5) |
| `sort` | enum | `rating_desc` (default), `fee_asc`, `fee_desc`, `experience_desc`, `name_asc` |
| `page`, `limit` | integer | Pagination |

#### Example request — discover doctors

```http
GET /api/doctors?specialization=Cardiology&maxFee=1000&sort=rating_desc&page=1&limit=5
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "Doctors fetched successfully",
  "data": [
    {
      "id": "cmx0frgfr0005x27bkjwlo2lt",
      "userId": "cmx0frgfr0004x27bdwip5lhs",
      "name": "Dr. Ananya Rao",
      "specialization": "Cardiology",
      "qualification": "MBBS, MD (Cardiology)",
      "experienceYears": 14,
      "consultationFee": 900,
      "clinicName": "HeartCare Clinic",
      "clinicAddress": "Sector 18, Noida, Uttar Pradesh",
      "avatarUrl": null,
      "isVerified": true,
      "ratingAvg": 5,
      "ratingCount": 5,
      "bio": "Interventional cardiologist with 14 years of experience..."
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 5, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
}
```

#### Example request — register a patient

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "name": "Rahul Sharma",
  "email": "rahul@example.com",
  "password": "Str0ngPass!",
  "phone": "+91 9810012345"
}
```

#### Example response — `201 Created`

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "cmx0h3...",
      "name": "Rahul Sharma",
      "email": "rahul@example.com",
      "role": "PATIENT",
      "phone": "+91 9810012345",
      "avatarUrl": null,
      "isActive": true,
      "doctorProfile": null
    }
  }
}
```

#### Example request — login

```http
POST /api/auth/login
```

```json
{ "email": "rahul.patient@medislot.test", "password": "Patient@123" }
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "Logged in successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": "cmx...", "name": "Rahul Sharma", "role": "PATIENT", "doctorProfile": null }
  }
}
```

#### Example error — `422 Validation failed`

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "A valid e-mail address is required" },
    { "field": "password", "message": "Password must be at least 8 characters" }
  ]
}
```

---

### Actor: Patient

**Authentication:** `Authorization: Bearer <token>` with `role = PATIENT` on every endpoint below.

| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| GET | `/auth/me` | Current profile with doctor details if applicable | Any logged-in user |
| PUT | `/auth/profile` | Update own name, phone, avatar URL | Any logged-in user |
| PUT | `/auth/change-password` | Change password (requires current password) | Any logged-in user |
| POST | `/auth/avatar` | Upload profile photo (`multipart/form-data`, field `avatar`, ≤ 2 MB, JPG/PNG/WEBP) | Any logged-in user |
| POST | `/appointments` | Book an available slot | Patient |
| GET | `/appointments/my` | Own appointments, filter by `status`, `from`, `to`, paginated | Patient |
| GET | `/appointments/:id` | One appointment (must be their own) | Patient (owner) |
| PATCH | `/appointments/:id/status` | Cancel own appointment (`CANCELLED` only) | Patient (owner) |
| GET | `/prescriptions/my` | Own prescriptions, paginated | Patient |
| GET | `/prescriptions/:id` | One prescription (must belong to them) | Patient (owner) |
| POST | `/reviews` | Review a completed appointment (once) | Patient |
| GET | `/reviews/my` | Reviews they have written | Patient |

#### Example request — book an appointment

```http
POST /api/appointments
Authorization: Bearer <patient_token>
Content-Type: application/json
```

```json
{
  "slotId": "cmx0frgfr0080x27bkjwlo2lt",
  "reason": "Recurring headaches for the past two weeks"
}
```

#### Example response — `201 Created`

```json
{
  "success": true,
  "message": "Appointment booked successfully. Waiting for doctor confirmation.",
  "data": {
    "id": "cmx0h1nfc0024yzp2ejlpu0dh",
    "status": "PENDING",
    "reason": "Recurring headaches for the past two weeks",
    "doctorNotes": null,
    "fee": 900,
    "createdAt": "2026-11-28T13:40:12.441Z",
    "slot": { "id": "cmx0frgfr0080x27bkjwlo2lt", "startsAt": "2026-12-30T11:30:00.000Z", "endsAt": "2026-12-30T12:00:00.000Z" },
    "doctor": {
      "id": "cmx0frgfr0005x27bkjwlo2lt",
      "name": "Dr. Ananya Rao",
      "specialization": "Cardiology",
      "consultationFee": 900,
      "clinicName": "HeartCare Clinic",
      "clinicAddress": "Sector 18, Noida, Uttar Pradesh",
      "avatarUrl": null
    },
    "patient": { "id": "cmx0h3...", "name": "Rahul Sharma", "email": "rahul@example.com", "phone": "+91 9810012345" }
  }
}
```

#### Example error — `409 Conflict` (slot already taken)

```json
{
  "success": false,
  "message": "This slot was just booked by another patient. Please pick a different one."
}
```

#### Example request — cancel own appointment

```http
PATCH /api/appointments/cmx0h1nfc0024yzp2ejlpu0dh/status
Authorization: Bearer <patient_token>
```

```json
{ "status": "CANCELLED" }
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "Appointment cancelled successfully",
  "data": { "id": "cmx0h1nfc0024yzp2ejlpu0dh", "status": "CANCELLED", "slot": { "id": "..." } }
}
```

#### Example request — review a completed appointment

```http
POST /api/reviews
Authorization: Bearer <patient_token>
```

```json
{
  "appointmentId": "cmx0h1nfc0024yzp2ejlpu0dh",
  "rating": 5,
  "comment": "Explained everything clearly and did not rush."
}
```

#### Example response — `201 Created`

```json
{
  "success": true,
  "message": "Thank you! Your review has been submitted.",
  "data": {
    "id": "cmx0h4...",
    "appointmentId": "cmx0h1nfc0024yzp2ejlpu0dh",
    "patientId": "cmx0h3...",
    "doctorId": "cmx0frgfr0005x27bkjwlo2lt",
    "rating": 5,
    "comment": "Explained everything clearly and did not rush.",
    "createdAt": "2026-11-28T13:44:02.112Z"
  }
}
```

---

### Actor: Doctor

**Authentication:** `Authorization: Bearer <token>` with `role = DOCTOR`. Slot endpoints additionally require the profile to be **verified** (HTTP 403 otherwise).

| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| GET | `/doctors/me` | Own professional profile | Doctor |
| PUT | `/doctors/me` | Update speciality, qualification, fee, clinic, bio | Doctor |
| GET | `/doctors/me/stats` | Dashboard aggregates (today, pending, patients, earnings, rating) | Doctor |
| POST | `/slots` | Publish one slot (`startsAt` + `endsAt` or `durationMin`) | Doctor (verified) |
| POST | `/slots/bulk` | Generate slots for a date range and daily window | Doctor (verified) |
| GET | `/slots/mine` | Own upcoming slots with booking state | Doctor (verified) |
| PATCH | `/slots/:id/block` | Mark an available slot unavailable | Doctor (verified, owner) |
| PATCH | `/slots/:id/unblock` | Reopen a blocked slot | Doctor (verified, owner) |
| DELETE | `/slots/:id` | Delete an unbooked slot (409 if booked) | Doctor (verified, owner) |
| GET | `/appointments/doctor` | Own appointments, filter by status/date, paginated | Doctor |
| GET | `/appointments/:id` | One appointment (must be theirs) | Doctor (owner) |
| PATCH | `/appointments/:id/status` | `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW` | Doctor (owner) |
| POST | `/prescriptions` | Write a prescription for own confirmed/completed appointment | Doctor |
| GET | `/prescriptions/doctor` | Prescriptions they issued | Doctor |
| GET | `/prescriptions/:id` | One prescription (theirs) | Doctor (owner) |

#### Example request — generate a week of slots

```http
POST /api/slots/bulk
Authorization: Bearer <doctor_token>
```

```json
{
  "startDate": "2026-12-01",
  "endDate": "2026-12-07",
  "dailyStartTime": "10:00",
  "dailyEndTime": "13:00",
  "slotDurationMin": 30,
  "skipWeekends": true
}
```

#### Example response — `201 Created`

```json
{
  "success": true,
  "message": "25 slot(s) created successfully",
  "data": { "requested": 25, "created": 25, "skipped": 0 }
}
```

> Re-running the same request is safe: a unique constraint on `(doctorId, startsAt)` makes the operation idempotent, and existing slots are reported as `skipped`.

#### Example request — confirm an appointment

```http
PATCH /api/appointments/cmx0h1nfc0024yzp2ejlpu0dh/status
Authorization: Bearer <doctor_token>
```

```json
{ "status": "CONFIRMED" }
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "Appointment confirmed successfully",
  "data": { "id": "cmx0h1nfc0024yzp2ejlpu0dh", "status": "CONFIRMED", "doctorNotes": null }
}
```

#### Example error — `409 Conflict` (invalid transition)

```json
{
  "success": false,
  "message": "Cannot change status from COMPLETED to COMPLETED"
}
```

#### Example request — write a prescription

```http
POST /api/prescriptions
Authorization: Bearer <doctor_token>
```

```json
{
  "appointmentId": "cmx0h1nfc0024yzp2ejlpu0dh",
  "diagnosis": "Tension-type headache",
  "medicines": [
    { "name": "Paracetamol", "dosage": "500 mg", "frequency": "Twice a day after meals", "durationDays": 5 },
    { "name": "Vitamin D3", "dosage": "1 tablet", "frequency": "Once a day", "durationDays": 30 }
  ],
  "advice": "Drink plenty of water and avoid skipping meals.",
  "followUpDate": "2026-12-12"
}
```

#### Example response — `201 Created`

```json
{
  "success": true,
  "message": "Prescription created successfully",
  "data": {
    "id": "cmx0h5...",
    "appointmentId": "cmx0h1nfc0024yzp2ejlpu0dh",
    "diagnosis": "Tension-type headache",
    "medicines": [
      { "name": "Paracetamol", "dosage": "500 mg", "frequency": "Twice a day after meals", "durationDays": 5 }
    ],
    "advice": "Drink plenty of water and avoid skipping meals.",
    "followUpDate": "2026-12-12T00:00:00.000Z",
    "createdAt": "2026-11-28T13:50:00.000Z"
  }
}
```

---

### Actor: Administrator

**Authentication:** `Authorization: Bearer <token>` with `role = ADMIN`. Every endpoint in this group is rejected with `403` for other roles.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/stats` | Platform dashboard: users, appointments, revenue, 7-day series, top doctors, specialities |
| GET | `/admin/users` | All users; filter by `role`, `q`, `isActive`; paginated |
| PATCH | `/admin/users/:id/status` | Activate / deactivate an account (`{ "isActive": false }`) |
| GET | `/admin/doctors` | All doctor profiles; filter by `verified`, `q`; paginated |
| PATCH | `/admin/doctors/:id/verify` | Approve or revoke a doctor (`{ "isVerified": true }`) |
| GET | `/appointments` | Every appointment on the platform, filterable and paginated |
| GET | `/appointments/:id` | Any single appointment |
| PATCH | `/appointments/:id/status` | Confirm / complete / cancel / no-show any appointment |

#### Example request — platform statistics

```http
GET /api/admin/stats
Authorization: Bearer <admin_token>
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "Dashboard statistics fetched successfully",
  "data": {
    "users": { "total": 12, "active": 12, "patients": 4, "doctors": 7, "pendingVerification": 1 },
    "appointments": {
      "total": 49,
      "byStatus": { "PENDING": 6, "CONFIRMED": 0, "COMPLETED": 36, "CANCELLED": 7, "NO_SHOW": 0 },
      "last7Days": [
        { "date": "2026-11-22", "appointments": 3 },
        { "date": "2026-11-23", "appointments": 5 }
      ]
    },
    "revenue": 30300,
    "specializations": [{ "name": "Cardiology", "doctors": 1 }],
    "topDoctors": [
      { "id": "cmx0frgfr0005x27bkjwlo2lt", "name": "Dr. Ananya Rao", "specialization": "Cardiology", "ratingAvg": 5, "ratingCount": 5 }
    ],
    "recentAppointments": [
      {
        "id": "cmx0h1nfc0024yzp2ejlpu0dh",
        "status": "COMPLETED",
        "startsAt": "2026-11-27T04:30:00.000Z",
        "patientName": "Priya Nair",
        "doctorName": "Dr. Rahul Menon"
      }
    ]
  }
}
```

#### Example request — approve a doctor

```http
PATCH /api/admin/doctors/cmx0frgfr0099x27bkjwlo2lt/verify
Authorization: Bearer <admin_token>
```

```json
{ "isVerified": true }
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "Doctor verified successfully",
  "data": {
    "id": "cmx0frgfr0099x27bkjwlo2lt",
    "name": "Dr. Kabir Anand",
    "specialization": "Psychiatry",
    "isVerified": true,
    "email": "kabir.anand@medislot.test"
  }
}
```

#### Example request — deactivate a user

```http
PATCH /api/admin/users/cmx0frgfr0004x27bdwip5lhs/status
Authorization: Bearer <admin_token>
```

```json
{ "isActive": false }
```

#### Example response — `200 OK`

```json
{
  "success": true,
  "message": "User deactivated successfully",
  "data": { "id": "cmx0frgfr0004x27bdwip5lhs", "name": "Dr. Ananya Rao", "role": "DOCTOR", "isActive": false }
}
```

#### Example error — `400 Bad request`

```json
{ "success": false, "message": "You cannot change the status of your own account" }
```

---

## Business Rules & Data Integrity

These rules are enforced in the API and database, not only in the UI.

**Authentication & accounts**

1. Passwords are hashed with bcrypt (10 salt rounds); `passwordHash` is never returned by any endpoint.
2. Login failures return the **same** message for an unknown e-mail and a wrong password, so the API cannot be used to enumerate accounts.
3. Every authenticated request reloads the user from the database. Deactivating an account blocks access immediately, even with a valid token.
4. Credential endpoints are rate limited per IP (default 50 requests per 15 minutes, configurable with `AUTH_RATE_LIMIT_MAX`) to slow down brute-force attempts.

**Doctors & slots**

5. A new doctor profile is created with `isVerified = false` and is excluded from all public queries until an admin approves it.
6. Only verified, active doctors can publish or manage slots.
7. `(doctorId, startsAt)` is unique — a doctor cannot publish the same start time twice, which makes bulk generation idempotent.
8. Slots must start in the future; `endsAt` must be after `startsAt`.
9. A `BOOKED` slot cannot be deleted or blocked; the appointment must be cancelled first.

**Appointments**

10. Booking is atomic: a slot is claimed with a conditional update inside a transaction, so two patients cannot book the same slot. The loser receives `409`.
11. A patient cannot hold two active (`PENDING`/`CONFIRMED`) appointments at the same start time, and cannot book their own doctor profile.
12. Allowed status transitions:

| Actor | Transition | From |
| --- | --- | --- |
| Patient | → `CANCELLED` | `PENDING`, `CONFIRMED` |
| Doctor / Admin | → `CONFIRMED` | `PENDING` |
| Doctor / Admin | → `COMPLETED` | `CONFIRMED` |
| Doctor / Admin | → `NO_SHOW` | `CONFIRMED` |
| Doctor / Admin | → `CANCELLED` | `PENDING`, `CONFIRMED` |

`COMPLETED`, `CANCELLED` and `NO_SHOW` are terminal.

13. Cancelling an appointment whose slot is still in the future releases the slot back to `AVAILABLE`.
14. Any actor can read an appointment only if they are its patient, its doctor, or an admin.

**Clinical records & reviews**

15. A prescription requires a `CONFIRMED` or `COMPLETED` appointment owned by that doctor, and is unique per appointment.
16. A review requires a `COMPLETED` appointment owned by that patient, is unique per appointment, and must be 1–5.
17. Creating a review recalculates the doctor's `ratingAvg` and `ratingCount` **in the same transaction**, so public listings never show a stale rating.
18. Users are soft-deleted (`isActive = false`) so that appointment and prescription history remains intact.

---

## Project Structure

```
medislot/
├── README.md
├── docker-compose.yml              # optional PostgreSQL + Adminer
├── docs/
│   └── screenshots/                # referenced by this README
│
├── backend/                        # Express REST API
│   ├── package.json
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma           # data model (User, DoctorProfile, Slot, ...)
│   │   ├── migrations/             # versioned SQL migrations
│   │   └── seed.js                 # deterministic demo data
│   ├── src/
│   │   ├── server.js               # HTTP server + graceful shutdown
│   │   ├── app.js                  # express app, security, CORS, static uploads
│   │   ├── config/env.js           # validated environment variables
│   │   ├── lib/prisma.js           # single PrismaClient instance
│   │   ├── middleware/
│   │   │   ├── auth.js             # authenticate, authorize(RBAC), requireVerifiedDoctor
│   │   │   ├── validate.js         # Zod request validation
│   │   │   ├── upload.js           # Multer avatar upload
│   │   │   └── errorHandler.js     # central error → JSON, Prisma error mapping
│   │   ├── validators/schemas.js   # every request contract
│   │   ├── controllers/            # auth, doctor, slot, appointment, prescription, review, admin
│   │   ├── routes/                 # one router per resource + index
│   │   └── utils/                  # ApiError, asyncHandler, jwt, response, serializers, pagination
│   ├── uploads/avatars/            # uploaded profile photos
│   └── tests/api.test.js           # 82-check end-to-end API suite
│
└── frontend/                       # React SPA
    ├── package.json
    ├── vite.config.js              # dev server + /api and /uploads proxy
    ├── index.html
    └── src/
        ├── main.jsx                # providers + router bootstrap
        ├── App.jsx                 # all routes with role guards
        ├── styles.css              # design tokens and components
        ├── api/client.js           # axios instance, JWT interceptor, error helper
        ├── context/                # AuthContext, ToastContext
        ├── components/             # Layout, ProtectedRoute, DoctorCard, AppointmentCard, ui.jsx
        ├── utils/format.js         # date/currency/status formatting
        └── pages/
            ├── Home, Doctors, DoctorDetail, Login, Register, NotFound, AppointmentDetail
            ├── patient/             # dashboard, appointments, prescriptions, profile
            ├── doctor/              # dashboard, appointments, slots, profile
            └── admin/               # dashboard, users, doctors
```

---

## Testing

### Automated API suite

With the API running (`npm run dev` in `backend/`):

```bash
cd backend
npm test
```

The suite runs **82 assertions** covering every actor and endpoint, including security negatives:

- login/logout, wrong password, validation errors, duplicate registration
- public listing hides unverified doctors and never leaks e-mail addresses
- booking, double-booking (409), cross-patient access (403), patient status escalation (403)
- status transitions, invalid transition (409), cancellation releasing the slot
- prescription uniqueness and validation, review rules and rating recalculation
- slot creation, duplicate slot time, past slot rejection, bulk generation, block/unblock/delete rules
- admin statistics, doctor verification, user deactivation blocking login, self-deactivation guard

Expected tail:

```
Result: 82 passed, 0 failed
```

> The suite mutates data. Run `npm run db:seed` first (and again afterwards) for a clean demo state.

### Manual checks

1. Two browsers booking the same slot — the second receives "This slot was just booked by another patient."
2. Deactivate a doctor as admin, then reload their public page — the listing disappears.
3. Open `/admin` while signed in as a patient — redirected to the patient dashboard, and the API returns `403` if called directly.

---

## Screenshots

| Find a doctor | Doctor profile & booking |
| --- | --- |
| ![Find a doctor](docs/screenshots/02-find-doctor.png) | ![Booking](docs/screenshots/03-doctor-booking.png) |

| Patient dashboard | Doctor dashboard |
| --- | --- |
| ![Patient dashboard](docs/screenshots/04-patient-dashboard.png) | ![Doctor dashboard](docs/screenshots/06-doctor-dashboard.png) |

| Doctor slot manager | Admin dashboard |
| --- | --- |
| ![Doctor slots](docs/screenshots/07-doctor-slots.png) | ![Admin dashboard](docs/screenshots/09-admin-dashboard.png) |

| Patient appointments | Admin approvals |
| --- | --- |
| ![Patient appointments](docs/screenshots/05-patient-appointments.png) | ![Admin approvals](docs/screenshots/10-admin-approvals.png) |

Also available: [`01-home.png`](docs/screenshots/01-home.png), [`08-doctor-appointments.png`](docs/screenshots/08-doctor-appointments.png).

---

## Known Limitations & Future Scope

Deliberately out of scope for the capstone (each is a clean extension point):

- **Payments** — fees are recorded (`Appointment.fee`) and paid at the clinic; no gateway is integrated.
- **Notifications** — no e-mail/SMS reminders yet. The natural place is a queue in `createAppointment` and `updateAppointmentStatus`.
- **Refresh tokens** — a single access token (7 days). Adding rotation would suit a production deployment.
- **Real-time updates** — appointment lists refresh on action rather than via WebSockets.
- **Video consultations** — in-person only; a `mode` enum on `Slot` would extend it.
- **File attachments** — only profile images are uploaded; prescriptions could accept lab reports the same way.

Planned next steps: e-mail confirmations, doctor-side calendar export (iCal), CSV export for admins, and pagination on the doctor's slot list.

---

## Team & Contributions

| Member | Roll No. | Section | Responsibility | Modules |
| --- | --- | --- | --- | --- |
| Deep Saha | 2501010058 | C | Full-stack development | Backend & database, frontend, admin dashboard, testing, documentation |


---

## Academic Integrity Note

This project was built for the Web Development 3 capstone. It uses open-source libraries listed in the stack table; all application code (schema, controllers, components, documentation) was written for this submission.

## License

Released for academic use. Add a licence of your choice (e.g. MIT) if you plan to publish it publicly.
