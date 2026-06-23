# Team Leave Calendar

A small full-stack leave request and on-call planning application.

## Features

- Create leave requests for four fixed team members: Alice, Bob, Charlie, and Diana.
- Validate required reasons, valid date ranges, and overlapping leave requests.
- Review requests with `Pending`, `Approved`, and `Rejected` statuses.
- Persist requests in a local SQLite database.
- Generate the next eight weeks of on-call rotation.
- Highlight conflicts when the on-call team member has approved leave.

## Technology Stack

### Frontend

- React 19
- TypeScript
- Vite
- CSS

### Backend

- Node.js
- Express 5
- TypeScript
- SQLite
- better-sqlite3

### Tooling

- ESLint
- tsx
- concurrently

## Prerequisites

- Node.js 20 or later
- npm 10 or later

## Installation

Clone the repository and install all dependencies:

```bash
npm install
```

The SQLite database is created automatically on the first backend start at:

```text
server/data/team-leave-calendar.sqlite
```

The database file is intentionally excluded from version control.

## Running the Application

Start the frontend and backend together:

```bash
npm run dev:full
```

Then open the frontend in your browser:

```text
http://localhost:5173
```

The backend API runs on:

```text
http://localhost:3001
```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite frontend development server. |
| `npm run server` | Starts the Express API server. |
| `npm run dev:full` | Starts the frontend and backend together. |
| `npm run typecheck:server` | Type-checks the backend code. |
| `npm run lint` | Runs ESLint across the project. |
| `npm run build` | Builds the frontend for production. |
| `npm run preview` | Serves the production frontend build locally. |

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns the API health status. |
| `GET` | `/api/team-members` | Returns all team members. |
| `GET` | `/api/leave-requests` | Returns all leave requests. |
| `POST` | `/api/leave-requests` | Creates a new leave request. |
| `PATCH` | `/api/leave-requests/:id/status` | Updates a request status. |
| `GET` | `/api/on-call-schedule?weeks=8` | Returns the on-call schedule and conflicts. |

## Leave Request Statuses

The API stores the following values:

- `Pending`
- `Approved`
- `Rejected`

The user interface displays their Hungarian equivalents.
