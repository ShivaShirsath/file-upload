# Architecture Overview

This document describes the high-level architecture of the LLD Dropbox-style File Storage & Sync Platform.

## System Block Diagram

```mermaid
graph TD
    ClientA[Device A: React App] <-->|WebSockets Sync| WS[WebSocket Controller]
    ClientA -->|REST APIs: Upload/Download| API[FastAPI Application]
    
    ClientB[Device B: React App] <-->|WebSockets Sync| WS
    ClientB -->|REST APIs| API

    subgraph Backend Services
        API --> Auth[Auth Service]
        API --> Upload[Upload Service]
        API --> Download[Download Service]
        API --> Folder[Folder Service]
        API --> Sync[Sync Service]
    end

    subgraph Data Tier
        Auth --> Repos[Repositories]
        Upload --> Repos
        Download --> Repos
        Folder --> Repos
        Sync --> Repos
        
        Repos --> DB[(PostgreSQL Database)]
    end

    subgraph Storage Tier
        Upload --> StorageProv[StorageProvider Interface]
        Download --> StorageProv
        StorageProv --> LocalSim[LocalStorageProvider Implementation]
        LocalSim --> Disk[(Local File System Simulation)]
    end
```

## Architectural Components

1. **Client Tier**:
   - Built using **React, TypeScript (strict mode)** and **Vite**.
   - Handles client-side chunking: Slices large files into 5MB chunks and uploads them in parallel using an asynchronous queue.
   - Leverages **Zustand** for centralized, atomic state management.
   - Connected via a bi-directional **WebSocket** connection for instant synchronization pushes.

2. **API Controller Tier (FastAPI)**:
   - Exposes REST endpoints for authentication, file transfers, and folder operations.
   - Exposes WebSocket route `/sync/ws` for real-time synchronization.
   - Utilizes dependency injection to pass db sessions and authenticate requests via JWT tokens.

3. **Service Layer**:
   - Implements specific business logic (e.g. Auth, Upload, Download, Directory management, Sync events).
   - Injects concrete providers that implement generic domain interfaces (e.g., `StorageProvider` interface injected into `UploadService` and `DownloadService`).

4. **Data Access Repository Layer**:
   - Isolates database queries and mutations (SQLAlchemy ORM) from the business service logic.

5. **Storage Layer**:
   - Simulated locally on disk at `/storage`.
   - Organizes content addressable chunks (`/storage/chunks/{sha256}`), compiled file versions (`/storage/versions/{sha256}`), and temporary upload session caches.
