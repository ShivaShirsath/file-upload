# Architectural Design Decisions

This document captures the key LLD decisions, design patterns, and engineering trade-offs made in the implementation of the Dropbox-style platform.

---

## 1. Composition Over Inheritance

### Decision
All services and utilities are designed using composition instead of base class inheritance hierarchies.

### Rationale
- Deep inheritance binds subclasses tightly to parent implementations (the Fragile Base Class problem).
- By using composition, the `UploadService` delegates responsibilities to a `StorageProvider` and a `ConflictResolver` via explicit constructor injection.
- This allows testing each class in isolation using mocked providers (interfaces), supporting mock test suites.

---

## 2. Content-Addressable Storage (Block-Level Deduplication)

### Decision
Chunks are stored named after their SHA-256 hash checksums (`/storage/chunks/{sha256}`) rather than file IDs.

### Rationale
- If multiple users upload the exact same file, or if a user copies a large file to another folder, the blocks will produce identical hashes.
- During finalization, the backend queries if a chunk checksum is already stored. If yes, it links the version to the existing chunk and discards the new bytes.
- This saves substantial disk storage and network bandwidth, mirroring production deduplication pipelines (like Dropbox or Git).

---

## 3. Strict Style Objects on Frontend

### Decision
The frontend uses JavaScript style objects (CSS-in-JS pattern) instead of `.css` files.

### Rationale
- Satisfies the USER styling rules.
- Scopes CSS styling tightly to React components, preventing global stylesheet pollution.
- Simplifies compiling and local distribution by keeping all UI layout definitions inside standard `.tsx` files.

---

## 4. Exception Handling Strategy

### Decision
The system uses a domain-driven exception hierarchy (`exceptions/exceptions.py`) separated from the HTTP layer.

### Rationale
- The service layer remains clean of FastAPI import requirements. It throws domain exceptions (e.g. `FileConflictError`, `SessionNotFoundError`).
- A FastAPI global exception mapper handler (`exceptions/handlers.py`) registers middleware at the top level to intercept these domain exceptions and map them to HTTP status codes (e.g., mapping `InvalidCredentialsError` to `401 Unauthorized` and `FileConflictError` to `409 Conflict`).

---

## 5. Scalability Trade-offs

| Component | Current Implementation | Production Scale equivalent | Migration Path |
| :--- | :--- | :--- | :--- |
| **Storage** | Local Filesystem | Amazon S3 / Google Cloud Storage | Write an `S3StorageProvider` implementing the `StorageProvider` interface. |
| **Sync Events** | Database Polling / Local WS | Redis Pub/Sub + Apache Kafka | Broadcast events to Kafka. Distributed consumers push to user sockets via horizontal WebSocket nodes. |
| **DB Transactions** | PostgreSQL Local | Distributed CockroachDB / Spanner | Leverages ORM mapping; use distributed transaction coordinators. |
| **Delta Sync** | Whole Chunk Exchange | Rsync / Binary Delta Hashing | Compute diff-match-patch delta files and only transmit changes. |

---

## 6. Direct Bcrypt Hashing (Python 3.14 Compatibility)

### Decision
The authentication module calls the `bcrypt` library directly to hash and check passwords, bypassing the `passlib.context.CryptContext` wrapper.

### Rationale
- `passlib` is an unmaintained project which relies on internal metadata variables from `bcrypt` that were removed in modern versions (`bcrypt >= 4.0.0`).
- On modern Python environments (such as Python 3.14), compiling legacy versions of `bcrypt` causes compatibility failures.
- Bypassing the `passlib` wrapper and invoking `bcrypt` directly guarantees native performance and compatibility across all current and future Python runtimes.
