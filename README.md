# EventHive API

EventHive is an Event & Ticket Booking Platform backend for Assignment 2. It provides JWT authentication, role-based event management, public event browsing and search, transactional ticket booking, seat inventory protection, and booking cancellation.

The API is built with **Node.js, TypeScript, Express 5, PostgreSQL, native `pg`, bcrypt, JSON Web Tokens, and Zod**. It uses raw parameterized SQL and does not use an ORM.

## Live Deployment

- **Live Backend URL:** https://eventhive-api-4bvo.onrender.com/api/v1
- **Live API Base URL:** https://eventhive-api-4bvo.onrender.com/api/v1
- **GitHub Repository:** https://github.com/Mushfiq-Azam/B8A2

## Key Features

- User registration and login with bcrypt password hashing
- JWT authentication using `{ id, role }` payloads
- Attendee and organizer roles
- Organizer-only event creation, update, and deletion
- Public event listing, search, and event details
- Transactional ticket booking with overbooking prevention
- Transactional booking cancellation with seat restoration
- Event ownership and booking ownership checks
- Confirmed-booking deletion protection
- Centralized validation and error handling
- Automated end-to-end API tests against PostgreSQL

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript/TypeScript runtime |
| TypeScript | Strictly typed backend development |
| Express 5 | HTTP server and routing |
| PostgreSQL | Relational database |
| `pg` | Native PostgreSQL driver and connection pool |
| Raw SQL | Parameterized database queries |
| bcrypt | Password hashing |
| jsonwebtoken | JWT generation and verification |
| Zod | Request body validation |

## Prerequisites

- Node.js 20 or newer
- npm
- PostgreSQL 14 or newer, or a Neon PostgreSQL database
- Git

## Installation and Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/Mushfiq-Azam/B8A2.git
cd B8A2
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create the environment file

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

### 4. Configure environment variables

Update `.env` with your local or Neon PostgreSQL connection string and a secure JWT secret.

```env
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://username:password@localhost:5432/eventhive
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

Never commit `.env`. It is excluded by `.gitignore`.

## `.env.example`

```env
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://username:password@localhost:5432/eventhive
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

## PostgreSQL / Neon Database Setup

### Local PostgreSQL

Create the database:

```bash
createdb -h localhost -U postgres eventhive
```

If `psql` is not on your PATH on Windows, use the installed binaries explicitly:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\createdb.exe' -h localhost -U postgres eventhive
```

Apply the schema:

```bash
psql -h localhost -U postgres -d eventhive -v ON_ERROR_STOP=1 -f database/schema.sql
```

Windows PowerShell:

```powershell
$env:PGPASSWORD = 'YOUR_POSTGRES_PASSWORD'
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -h localhost -U postgres -d eventhive -v ON_ERROR_STOP=1 -f 'database/schema.sql'
```

Verify the schema:

```bash
psql -h localhost -U postgres -d eventhive -c "\dt"
psql -h localhost -U postgres -d eventhive -c "\d users"
psql -h localhost -U postgres -d eventhive -c "\d events"
psql -h localhost -U postgres -d eventhive -c "\d bookings"
```

Expected tables:

```text
public | bookings
public | events
public | users
```

### Neon PostgreSQL

1. Create a Neon project and database.
2. Copy the PostgreSQL connection string and keep `sslmode=require`.
3. Apply `database/schema.sql` using `psql` or the Neon SQL editor.

PowerShell:

```powershell
$env:DATABASE_URL = 'postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require'
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' $env:DATABASE_URL -v ON_ERROR_STOP=1 -f 'database/schema.sql'
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' $env:DATABASE_URL -c '\dt'
```

Bash:

```bash
export DATABASE_URL='postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require'
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "$DATABASE_URL" -c '\dt'
```

## Build, Run, and Test Commands

| Command | Description |
|---|---|
| `npm run dev` | Start the API in watch mode with `tsx` |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm run typecheck` | Type-check without emitting files |
| `npm start` | Start the compiled API from `dist/server.js` |
| `npm test` | Run the API and database schema tests |
| `npm run test:api` | Run the end-to-end API tests only |
| `npm run test:schema` | Run the database schema audit test only |

Run locally:

```bash
npm run dev
```

Build and run production output:

```bash
npm run build
npm start
```

Run tests:

```bash
npm run build
npm test
```

The API integration test starts the Express app on an ephemeral port, exercises all 10 required endpoints, and verifies the important edge cases. The schema test verifies the required tables, constraints, indexes, and triggers. The API tests remove only the uniquely named records they create.

GitHub Actions workflow `.github/workflows/ci.yml` applies the schema to a PostgreSQL service, builds the project, and runs all tests on every push and pull request.

The local API runs at `http://localhost:5000/api/v1`.

## Authentication

Protected endpoints accept either header format:

```http
Authorization: Bearer <JWT_TOKEN>
```

```http
Authorization: <JWT_TOKEN>
```

JWT payload:

```json
{
  "id": 1,
  "role": "organizer"
}
```

- `401` means authentication is missing, expired, malformed, or invalid.
- `403` means the token is valid but the user lacks permission or ownership.

Passwords are hashed with bcrypt and are never returned by the API.

## API Endpoints

### API Base Route

```http
GET /api/v1
```

**Access:** Public

Returns the API welcome response and a reference list of the available endpoints:

```json
{
  "success": true,
  "message": "Welcome to EventHive API",
  "data": {
    "name": "EventHive API",
    "version": "1.0.0",
    "status": "running",
    "endpoints": {
      "signup": "POST /api/v1/auth/signup",
      "login": "POST /api/v1/auth/login",
      "create_event": "POST /api/v1/events",
      "list_events": "GET /api/v1/events",
      "get_event": "GET /api/v1/events/:id",
      "update_event": "PATCH /api/v1/events/:id",
      "delete_event": "DELETE /api/v1/events/:id",
      "create_booking": "POST /api/v1/bookings",
      "list_bookings": "GET /api/v1/bookings",
      "cancel_booking": "PATCH /api/v1/bookings/:id/cancel"
    }
  }
}
```

This informational route does not replace or alter the 10 required assignment endpoints below.

| # | Method | Endpoint | Access | Authentication |
|---|---|---|---|---|
| 1 | POST | `/api/v1/auth/signup` | Public | Not required |
| 2 | POST | `/api/v1/auth/login` | Public | Not required |
| 3 | POST | `/api/v1/events` | Organizer | Required |
| 4 | GET | `/api/v1/events` | Public | Not required |
| 5 | GET | `/api/v1/events/:id` | Public | Not required |
| 6 | PATCH | `/api/v1/events/:id` | Event owner (organizer) | Required |
| 7 | DELETE | `/api/v1/events/:id` | Event owner (organizer) | Required |
| 8 | POST | `/api/v1/bookings` | Authenticated user | Required |
| 9 | GET | `/api/v1/bookings` | Authenticated user | Required |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner | Required |

### 1. Signup

```http
POST /api/v1/auth/signup
```

**Authentication:** Not required.

**Request body:**

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

`role` is optional and defaults to `attendee`. Valid roles are `attendee` and `organizer`.

**Success — `201 Created`:**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Signup does not return a JWT.

**Duplicate email — `409 Conflict`:**

```json
{
  "success": false,
  "message": "Email is already registered"
}
```

### 2. Login

```http
POST /api/v1/auth/login
```

**Authentication:** Not required.

**Request body:**

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "JWT_TOKEN",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

**Invalid credentials — `401 Unauthorized`:**

```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

### 3. Create Event

```http
POST /api/v1/events
```

**Authentication:** Required. Organizer only.

**Request body:**

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.0
}
```

`organizer_id` is never accepted from the client; it is taken from the authenticated JWT.

**Success — `201 Created`:**

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

### 4. Get All Events

```http
GET /api/v1/events
```

**Authentication:** Not required.

**Search (optional):**

```http
GET /api/v1/events?search=TypeScript
```

Search performs a case-insensitive partial match against `title` and `description`. Without a search parameter, events are returned newest first.

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": []
}
```

### 5. Get Event by ID

```http
GET /api/v1/events/:id
```

**Authentication:** Not required.

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Invalid event ID — `400 Bad Request`:**

```json
{
  "success": false,
  "message": "Invalid event ID"
}
```

**Missing event — `404 Not Found`:**

```json
{
  "success": false,
  "message": "Event not found"
}
```

### 6. Update Event

```http
PATCH /api/v1/events/:id
```

**Authentication:** Required. Event owner (organizer) only.

**Request body:** At least one field is required.

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

Updatable fields: `title`, `description`, `category`, `date`, `location`, `total_seats`, `price`.

If 10 confirmed tickets exist and `total_seats` changes to 60, `available_seats` becomes `60 - 10 = 50`. If the new total is less than confirmed tickets sold, the API returns `400`. Changing an event price does not change existing booking prices.

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

**Non-owner update — `403 Forbidden`:**

```json
{
  "success": false,
  "message": "You can only update your own events"
}
```

### 7. Delete Event

```http
DELETE /api/v1/events/:id
```

**Authentication:** Required. Event owner (organizer) only.

An event with confirmed bookings cannot be deleted.

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

**Event with confirmed bookings — `400 Bad Request`:**

```json
{
  "success": false,
  "message": "Cannot delete an event with confirmed bookings"
}
```

### 8. Book Event Tickets

```http
POST /api/v1/bookings
```

**Authentication:** Required. Authenticated attendee or organizer.

**Request body:**

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

**Business rules:**

1. The event must exist.
2. The user cannot book tickets for their own event.
3. The event must not have already started.
4. Enough seats must be available.
5. `total_price` is calculated as `tickets_booked × event.price`.
6. Available seats are decreased inside the same database transaction.
7. The booking is created with status `confirmed`.

**Success — `201 Created`:**

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

**Insufficient seats — `400 Bad Request`:**

```json
{
  "success": false,
  "message": "Insufficient available seats for this event"
}
```

**Booking own event — `403 Forbidden`:**

```json
{
  "success": false,
  "message": "You cannot book tickets for your own event"
}
```

### 9. Get User Bookings

```http
GET /api/v1/bookings
```

**Authentication:** Required. Authenticated user.

Only the authenticated user's bookings are returned, newest first.

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

### 10. Cancel Booking

```http
PATCH /api/v1/bookings/:id/cancel
```

**Authentication:** Required. Booking owner only.

**Business rules:**

1. The booking must exist.
2. The booking must belong to the authenticated user.
3. It must not already be cancelled.
4. The event must not have already started.
5. Status changes to `cancelled`.
6. Reserved seats are returned to the event inside the same transaction.

**Success — `200 OK`:**

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

**Already cancelled — `409 Conflict`:**

```json
{
  "success": false,
  "message": "Booking is already cancelled"
}
```

## Error Response Format

Validation errors:

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [
    {
      "field": "tickets_booked",
      "message": "Tickets booked must be at least 1"
    }
  ]
}
```

Business-rule / authorization / not-found errors:

```json
{
  "success": false,
  "message": "Insufficient available seats for this event"
}
```

Unexpected server errors:

```json
{
  "success": false,
  "message": "Internal server error"
}
```

## HTTP Status Codes

| Status | Meaning |
|---|---|
| `200` | Successful GET, PATCH, or DELETE |
| `201` | Resource created successfully |
| `400` | Validation or business-rule error |
| `401` | Missing or invalid authentication |
| `403` | Insufficient permissions or ownership failure |
| `404` | Resource or route not found |
| `409` | Duplicate resource or conflicting state |
| `500` | Internal server error |

## Database Schema Overview

The schema is defined in `database/schema.sql` and creates three tables.

### `users`

| Column | Type / Rule |
|---|---|
| `id` | `SERIAL PRIMARY KEY` |
| `name` | `VARCHAR(255) NOT NULL` |
| `email` | `VARCHAR(255) NOT NULL UNIQUE` |
| `password` | `TEXT NOT NULL` (bcrypt hash) |
| `role` | `VARCHAR(20) NOT NULL DEFAULT 'attendee'`, CHECK `attendee/organizer` |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP` |

### `events`

| Column | Type / Rule |
|---|---|
| `id` | `SERIAL PRIMARY KEY` |
| `title` | `VARCHAR(255) NOT NULL` |
| `description` | `TEXT NOT NULL` |
| `category` | `VARCHAR(100) NOT NULL` |
| `date` | `TIMESTAMPTZ NOT NULL` |
| `location` | `VARCHAR(255) NOT NULL` |
| `total_seats` | `INTEGER NOT NULL`, CHECK `> 0` |
| `available_seats` | `INTEGER NOT NULL`, CHECK `>= 0` and `<= total_seats` |
| `price` | `NUMERIC(10,2) NOT NULL`, CHECK `>= 0` |
| `organizer_id` | `INTEGER NOT NULL`, FK to `users(id)` |
| `created_at` / `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP` |

### `bookings`

| Column | Type / Rule |
|---|---|
| `id` | `SERIAL PRIMARY KEY` |
| `event_id` | `INTEGER NOT NULL`, FK to `events(id)` |
| `attendee_id` | `INTEGER NOT NULL`, FK to `users(id)` |
| `tickets_booked` | `INTEGER NOT NULL`, CHECK `> 0` |
| `total_price` | `NUMERIC(10,2) NOT NULL` |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'confirmed'`, CHECK `confirmed/cancelled` |
| `created_at` / `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP` |

### Indexes and Triggers

- Indexes: `events.organizer_id`, `events.date`, `bookings.event_id`, `bookings.attendee_id`, `bookings.status`
- `updated_at` triggers on `users`, `events`, and `bookings`
- `prevent_event_delete_with_confirmed_bookings` trigger blocks deleting events that still have confirmed bookings

## Project Structure

```text
B8A2/
├── database/
│   └── schema.sql
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   ├── db.ts
│   │   └── env.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── authorize.middleware.ts
│   │   ├── error.middleware.ts
│   │   └── validate.middleware.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.route.ts
│   │   │   ├── auth.service.ts
│   │   │   └── auth.validation.ts
│   │   ├── event/
│   │   │   ├── event.controller.ts
│   │   │   ├── event.route.ts
│   │   │   ├── event.service.ts
│   │   │   └── event.validation.ts
│   │   └── booking/
│   │       ├── booking.controller.ts
│   │       ├── booking.route.ts
│   │       ├── booking.service.ts
│   │       └── booking.validation.ts
│   ├── types/
│   │   └── express.d.ts
│   └── utils/
│       ├── AppError.ts
│       └── response.ts
├── tests/
│   └── api.test.ts
├── .env.example
├── .gitignore
├── package.json
├── render.yaml
├── tsconfig.json
└── README.md
```

## Deployment Instructions (Render + Neon)

### 1. Prepare Neon PostgreSQL

- Create a Neon project/database.
- Copy the connection string with `sslmode=require`.
- Run `database/schema.sql` against the Neon database.

### 2. Push code to GitHub

```bash
git status
git add .
git commit -m "Complete EventHive Assignment 2"
git push origin main
```

Confirm `.env` is not staged:

```bash
git check-ignore .env
```

### 3. Deploy on Render

This repository includes `render.yaml` for Render Blueprint deployment.

1. In Render, select **New → Blueprint**.
2. Connect the GitHub repository `https://github.com/Mushfiq-Azam/B8A2`.
3. Set `DATABASE_URL` to your Neon connection string.
4. Deploy.

Manual Render web service settings:

```text
Runtime: Node
Build Command: npm ci --include=dev && npm run build
Start Command: npm start
```

Environment variables:

```env
NODE_ENV=production
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
JWT_SECRET=<long-random-secret>
JWT_EXPIRES_IN=7d
```

Do not set a fixed `PORT` on Render; Render provides it automatically.

### 4. Verify deployment

```bash
curl -i https://eventhive-api-4bvo.onrender.com/api/v1/events
```

PowerShell:

```powershell
Invoke-RestMethod -Uri 'https://eventhive-api-4bvo.onrender.com/api/v1/events'
```

## Security Notes

- Parameterized SQL queries prevent SQL injection.
- bcrypt hashes passwords before storage.
- JWTs are verified with HS256 and the configured secret.
- Ownership and role checks are enforced in middleware and services.
- Booking and cancellation use database transactions and row locks.
- Duplicate emails and invalid booking states return `409`.
- Passwords and password hashes are never included in responses.

## Interview Video

**Interview Video:**  
`[PLACEHOLDER — Interview video link will be added before final submission]`

This video will contain answers to two technical questions from the assignment's specified question list. The public interview video link must be added before final submission by replacing the placeholder above.

## Submission

- **GitHub Repository:** https://github.com/Mushfiq-Azam/B8A2
- **Live Backend URL:** https://eventhive-api-4bvo.onrender.com/api/v1
- **Interview Video:** `[PLACEHOLDER — Interview video link will be added before final submission]`

The public interview video link must be added before final submission. Replace the placeholder in this section and the Interview Video section with the actual public video URL.

## License

ISC
