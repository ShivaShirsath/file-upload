# Object Modeling

This document details the object models used within the platform, including their properties, responsibilities, and relationships.

## UML Entity Relationship Diagram

```mermaid
classDiagram
    class User {
        +id: int
        +email: string
        +hashed_password: string
        +created_at: DateTime
    }

    class Device {
        +id: int
        +user_id: int
        +name: string
        +device_token: string
        +last_synced_at: DateTime
    }

    class Folder {
        +id: int
        +name: string
        +parent_id: int?
        +user_id: int
        +created_at: DateTime
        +updated_at: DateTime
    }

    class File {
        +id: int
        +name: string
        +folder_id: int?
        +user_id: int
        +size: bigint
        +mime_type: string
        +checksum: string
        +current_version_id: int?
        +is_deleted: boolean
        +created_at: DateTime
        +updated_at: DateTime
    }

    class FileVersion {
        +id: int
        +file_id: int
        +version_number: int
        +checksum: string
        +size: bigint
        +storage_path: string
        +created_at: DateTime
    }

    class FileChunk {
        +id: int
        +file_version_id: int
        +chunk_index: int
        +checksum: string
        +size: bigint
        +storage_path: string
    }

    class UploadSession {
        +id: string (UUID)
        +user_id: int
        +file_name: string
        +folder_id: int?
        +total_size: bigint
        +total_chunks: int
        +chunk_size: bigint
        +checksum: string
        +status: string
        +created_at: DateTime
    }

    class SyncEvent {
        +id: int
        +user_id: int
        +device_id: int?
        +event_type: string
        +file_id: int?
        +folder_id: int?
        +version_id: int?
        +sequence_number: int
        +created_at: DateTime
    }

    User "1" --> "*" Device : has
    User "1" --> "*" Folder : owns
    User "1" --> "*" File : owns
    User "1" --> "*" UploadSession : creates
    User "1" --> "*" SyncEvent : generates
    
    Folder "1" --> "*" Folder : subfolders (self-referential)
    Folder "1" --> "*" File : contains (association)
    
    File "1" *-- "*" FileVersion : contains (composition)
    FileVersion "1" *-- "*" FileChunk : contains (composition)
    Device "1" --> "*" SyncEvent : receives
```

## Relationships & Composition Explanation

1. **File and FileVersion (Composition)**:
   - A `File` owns its `FileVersion` history. A version cannot exist in isolation; if a `File` is permanently deleted, its associated versions are deleted.
2. **FileVersion and FileChunk (Composition)**:
   - A `FileVersion` is physically made of separate sequential segments called `FileChunk`s. These chunks compose the version's complete data structure.
3. **Folder and File (Association)**:
   - Files are logically grouped inside Folders. If a folder is deleted, its files are either orphaned, moved, or deleted, but they are separate lifecycle entities.

## Preference for Composition over Inheritance

Instead of having a base uploader class or generic storage class, the system uses composition:
- `UploadService` **has** a `StorageProvider` (composition).
- `UploadService` **has** a `ConflictResolver` (composition).

This makes swapping out the S3 storage backend or replacing conflict resolution strategies (e.g. moving from renaming to a collaborative merge) as simple as passing a different class instance to the constructor, fulfilling the **Open-Closed SOLID Principle**.
