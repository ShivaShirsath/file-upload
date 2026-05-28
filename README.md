# Dropbox-Style File Storage & Sync Platform

A production-style, fullstack implementation of a Dropbox-like File Storage & Sync Platform using strong Low-Level Design (LLD) principles.

This repository features a React + TypeScript frontend, a Python FastAPI backend, a PostgreSQL database, a content-addressable local chunking simulation, and real-time WebSocket synchronization.

---

## Project Structure

The project has been structured according to clean architecture and LLD standards:

```txt
/dropbox
  ├── docker-compose.yml       # Spin up local PostgreSQL container
  ├── package.json             # Workspace-level script orchestration
  ├── apps/
  │   ├── backend/             # Python FastAPI Application
  │   │   ├── main.py          # App entrypoint
  │   │   ├── config.py        # Settings management
  │   │   ├── database/        # Async engine & session
  │   │   ├── models/          # SQLAlchemy Database Models
  │   │   ├── repositories/    # Database Repository Layer
  │   │   ├── services/        # Domain Business Logic Services
  │   │   ├── interfaces/      # Abstract LLD Interfaces (Decoupling)
  │   │   ├── exceptions/      # Domain specific exceptions & handlers
  │   │   ├── websockets/      # WebSocket Connection Manager
  │   │   └── utils/           # Password hashing & file SHA-256 utils
  │   │
  │   └── frontend/            # React + Vite + TypeScript Application
  │       ├── src/
  │       │   ├── main.tsx     # App mount point
  │       │   ├── App.tsx      # Routing and page layout
  │       │   ├── store/       # State management (Zustand)
  │       │   ├── services/    # REST API wrappers & Chunking Upload logic
  │       │   ├── components/  # Sleek Dark UI Components
  │       │   └── pages/       # Login, Register, & Dashboard views
  │
  ├── docs/                    # Architectural LLD Design documents
  └── storage/                 # Local simulated cloud bucket
```

---

## Core LLD Features

1. **Strict Interfaces**: Swappable interfaces for `StorageProvider`, `ConflictResolver`, `ChunkUploader`, and `SyncStrategy` support modular provider replacement (e.g., swapping local storage for AWS S3).
2. **Content-Addressable Block Deduplication**: Files are uploaded in 5MB chunks. Each chunk is stored under its SHA-256 hash. Uploading duplicate chunks only references the existing block, saving massive storage.
3. **Log-Structured Sync Engine**: Device synchronization is driven by a sequential `SyncEvent` log. Clients catch up on missed events using sequence numbers and receive live updates via WebSockets.
4. **Interactive Conflict Resolution**: Colliding updates fork into `filename (conflicted copy).extension` files on the server. The frontend features an interactive conflict resolution dialog allowing users to keep both, discard yours, or overwrite the server copy.
5. **No CSS Files**: In accordance with constraints, the frontend uses strict JavaScript style objects (CSS-in-JS pattern) exclusively, avoiding global stylesheet pollution.

---

## API Endpoints List

### Authentication
* `POST /auth/register` - Registers a new user.
* `POST /auth/login` - Authenticates user and returns JWT token.

### Files & Uploads
* `POST /files/upload/init` - Starts a chunked upload session.
* `POST /files/upload/chunk` - Uploads a single file block (form-data).
* `POST /files/upload/complete` - Reassembles blocks, handles deduplication, and finalizes the file.
* `GET /files/:id/download` - Streams files/historic versions block-by-block.
* `PUT /files/:id/rename` - Renames a file.
* `DELETE /files/:id` - Marks a file as deleted.
* `GET /files/:id/versions` - Lists version history.
* `POST /files/:id/restore/:version_id` - Restores a file to an older version.

### Folder Management
* `POST /folders` - Creates a folder.
* `GET /folders/tree` - Returns a recursive JSON tree of folders and files.
* `PUT /folders/:id` - Renames a folder.
* `DELETE /folders/:id` - Recursively deletes a folder.

### Synchronization
* `POST /sync/devices` - Registers a client device.
* `POST /sync/events` - Catch-up API to pull missed events.
* `WS /sync/ws?token=JWT` - Direct WebSocket endpoint for live broadcast.

---

## Quickstart Setup

### Prerequisites
- Docker & Docker Compose
- Python 3.10+
- Node.js 18+

### Step 1: Run PostgreSQL
Start the local PostgreSQL container using Docker Compose:
```bash
docker-compose up -d
```
*Note: This creates a PostgreSQL instance listening on port `5432` with username `postgres`, password `postgres`, and database `dropbox`.*

### Step 2: Install and Start the Backend
1. Navigate to the backend directory:
   ```bash
   cd apps/backend
   ```
2. Create a virtual environment and activate it:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Copy the environment variables template and configure it (a pre-configured `.env` is already provided):
   ```bash
   # Make sure the paths in .env point to your workspace locations
   ```
5. Start the FastAPI development server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
*Note: At startup, FastAPI will automatically connect to PostgreSQL and create all database tables.*

### Step 3: Install and Start the Frontend
1. Open a new terminal tab and navigate to the frontend directory:
   ```bash
   cd apps/frontend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:3000`.

---

## Verification & Testing Guide

To test conflict resolution and real-time syncing:
1. Open two separate browser tabs at `http://localhost:3000` (representing Tab A and Tab B).
2. Log into Tab A and Tab B with the same user account.
3. Upload a file or create a folder in Tab A.
4. Observe that Tab B receives a WebSocket update and refreshes its folder explorer list instantly.
5. Inspect the `/storage` directory to see your uploaded file split into chunks inside `/storage/chunks` and merged inside `/storage/versions`.
