# Object Interactions & Sequences

This document outlines the interaction lifecycle of key operations using sequence diagrams.

## 1. File Upload Interaction

```mermaid
sequenceType: upload
sequenceDiagram
    autonumber
    actor User as User
    participant FE as Frontend Client
    participant API as FastAPI Backend
    participant US as UploadService
    participant SP as LocalStorageProvider
    database DB as PostgreSQL DB

    User->>FE: Select file to upload
    FE->>FE: Slices file & computes chunk hashes
    FE->>API: POST /files/upload/init
    API->>US: initialize_session()
    US->>DB: Create UploadSession (INITIATED)
    US->>SP: Create temp session directory
    DB-->>FE: Return session_id & uploaded_chunks (for resuming)

    loop For each missing chunk index
        FE->>API: POST /files/upload/chunk
        API->>US: upload_chunk(session_id, index, bytes, hash)
        US->>US: Verify chunk SHA-256
        US->>SP: Save chunk to temp folder
        API-->>FE: Return success
    end

    FE->>API: POST /files/upload/complete
    API->>US: finalize_session(session_id)
    loop For each chunk
        US->>DB: Check if chunk hash exists (Deduplication)
        alt Chunk Exists
            US->>SP: Delete uploaded temp chunk
        else Chunk is New
            US->>SP: Save chunk to /storage/chunks/hash
        end
    end
    US->>SP: merge_chunks() into /storage/versions/file_hash
    US->>DB: Create File, FileVersion, FileChunk records
    US->>DB: Create SyncEvent (sequence_number += 1)
    US->>API: Broadcast sync_event via WebSockets
    API-->>FE: Return FileResponse
```

## 2. Real-Time Sync Event Broadcast

```mermaid
sequenceDiagram
    autonumber
    participant ClientA as Device A (Uploader)
    participant Server as FastAPI Sync Engine
    participant ClientB as Device B (Sync Target)

    ClientA->>Server: Finishes uploading file
    Server->>Server: Commits transaction & creates SyncEvent
    Server->>Server: Triggers WebSocket connection broadcast
    Server-->>ClientB: WS Send Event: { type: "sync_event", event_type: "FILE_CREATED", ... }
    Note over ClientB: Client B receives live push notification
    ClientB->>Server: GET /folders/tree
    Server-->>ClientB: Returns updated directory tree
    Note over ClientB: Client B UI refreshes automatically
```

## 3. Streaming Download Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant FE as Frontend
    participant API as FastAPI
    participant DS as DownloadService
    participant SP as LocalStorageProvider

    User->>FE: Click Download File
    FE->>API: GET /files/{id}/download?token=JWT
    API->>DS: get_download_stream()
    DS->>SP: read_file_stream(version.storage_path)
    loop Stream chunks (1MB blocks)
        SP-->>API: Yield bytes block
        API-->>FE: Stream bytes block to browser
    end
    FE->>User: Save file to disk (attachment)
```

## 4. Conflict Resolution Interaction

```mermaid
sequenceDiagram
    autonumber
    participant FE as Frontend (Device B)
    participant API as FastAPI
    participant US as UploadService
    participant CR as RenameConflictResolver
    database DB as PostgreSQL DB

    Note over FE, DB: Device A updated file.pdf on server. Device B was offline or had stale UI.
    FE->>API: POST /files/upload/complete
    API->>US: finalize_session()
    US->>DB: Fetch file metadata
    Note over US: US checks if server file updated_at > session.created_at
    US->>CR: resolve(client_checksum, server_file_id)
    CR->>DB: Create new File renamed to "file (conflicted copy).pdf"
    CR-->>US: Return conflict_file
    US->>DB: Save FileVersion 1 under conflicted_file
    US->>DB: Create SyncEvent for conflicted copy
    US-->>FE: Return conflicted FileResponse
    Note over FE: FE displays "Conflict Detected" banner in UI
```
