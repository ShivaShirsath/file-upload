# Sync Engine Design

This document details the event-driven synchronization engine used to keep multiple clients/devices in sync.

## Log-Structured Sync Model

The platform implements a **log-structured sync model** where every mutation (file created, folder renamed, file deleted) is recorded in a sequential transaction log called `SyncEvent`.

### Properties of `SyncEvent`
- **`sequence_number`**: An incrementing counter managed per user. It functions as a logical clock (similar to a Lamport Timestamp).
- **`event_type`**: Action performed (`FILE_CREATED`, `FILE_UPDATED`, `FILE_DELETED`, `FOLDER_CREATED`, `FOLDER_UPDATED`, `FOLDER_DELETED`).
- **Target References**: Foreign keys to the affected `File`, `Folder`, or `FileVersion`.

## Catch-Up Mechanism

When a device connects to the platform, it reconciles its state using a two-tier synchronization strategy:

### 1. Passive Pull (Catch-Up)
When a client boots or reconnects after being offline:
1. It reads its last successfully processed sequence number from local storage (e.g. `lastSequenceNumber = 42`).
2. It sends a catch-up request: `POST /sync/events` with payload `{"device_token": "client_abc", "last_sequence_number": 42}`.
3. The server queries the database:
   ```sql
   SELECT * FROM sync_events WHERE user_id = :user_id AND sequence_number > 42 ORDER BY sequence_number ASC;
   ```
4. The server returns all missed events. The client applies them in order and updates its local `lastSequenceNumber` to the maximum sequence number returned.

### 2. Active Push (WebSockets)
While online, the client maintains a persistent WebSocket connection:
1. When any device performs a write operation (e.g., Device A completes a upload), the backend creates a `SyncEvent` (e.g. Seq #43).
2. The `SyncService` fetches all active WebSocket connections for the user and broadcasts the sync event details.
3. The connected client (Device B) receives the JSON message:
   ```json
   {
     "type": "sync_event",
     "event": {
       "id": 12,
       "event_type": "FILE_CREATED",
       "sequence_number": 43,
       "created_at": "2026-05-27T10:00:00Z"
     }
   }
   ```
4. Rather than pulling raw files, Device B receives the event and fetches the updated directory tree, updating its UI dynamically.

## Conflict Resolution Logic

If two devices write to the same path concurrently:
- The server checks if the server file's `updated_at` date is newer than the client's `UploadSession` initialization timestamp.
- If it is, the server forks the write:
  1. It merges the chunks into a separate file version.
  2. It creates a new file entity named `original_name (DeviceName's conflicted copy Timestamp).extension`.
  3. It generates a `FILE_CREATED` event for this new file.
  4. The client receives a push sync event and alerts the user of the conflicted copy, prompting them to resolve it via the Conflict Resolution Dialog.
