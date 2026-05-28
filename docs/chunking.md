# Chunking & Deduplication System

This document outlines the file chunking, integrity validation, and content-addressable deduplication logic used in the platform.

## Why Chunking Matters

1. **Large File Transfers**:
   - Browsers and servers have limits on payload sizes. Chunking allows uploading files of arbitrary sizes (e.g. 5GB+) by splitting them into small, manageable 5MB segments.
2. **Resume Capabilities**:
   - If an upload fails at 90%, only the missing chunks need to be re-uploaded. The frontend queries the backend via the `sessionId` to discover which chunk indexes are already verified.
3. **Parallel Uploads**:
   - Multiple chunks can be sent to the backend concurrently using browser thread queues, fully utilizing network bandwidth.
4. **Memory Optimization**:
   - The server does not keep the entire file in RAM; it writes chunks to disk as they arrive.

## Chunking & Reassembly Flow

```mermaid
graph TD
    File[Large File] -->|Slice into 5MB parts| C0[Chunk 0] & C1[Chunk 1] & C2[Chunk 2]
    C0 -->|Verify SHA-256| Hash0[Hash 0]
    C1 -->|Verify SHA-256| Hash1[Hash 1]
    C2 -->|Verify SHA-256| Hash2[Hash 2]
    
    subgraph Client-Side
        Hash0 & Hash1 & Hash2 -->|Hash of Joined Hashes| GlobalHash[File SHA-256 Checksum]
    end

    C0 & C1 & C2 -->|Uploaded in Parallel| TempStore[Temp Session Directory]
    TempStore -->|All Chunks Present| Deduplicate{Check DB for chunk hash}
    
    Deduplicate -->|Exists| Link[Delete Temp & Link to Global Chunk]
    Deduplicate -->|New| Move[Move to /storage/chunks/hash]
    
    Link & Move -->|Merge Chunks in Order| Merged[Save to /storage/versions/file_hash]
```

## Content-Addressable Deduplication

When a session is finalized:
1. The backend reads each chunk and computes its SHA-256 hash.
2. It queries `FileChunk` table to check if another file version already uploaded a chunk with the exact same hash.
3. **If it exists**:
   - The backend deletes the uploaded temporary chunk file.
   - It links the new file version's chunk model row to the existing global path on disk.
   - This represents **deduplication** at a block level, saving significant disk space.
4. **If it does not exist**:
   - The backend moves the chunk to `/storage/chunks/{chunk_hash}`.

## Reassembly on Download

When a user downloads a file:
1. The backend resolves the file's current version and fetches the list of associated chunks.
2. It iterates through the chunks in index order.
3. It streams the bytes of each chunk sequentially to the client using a FastAPI `StreamingResponse` (generator yielding chunk buffers in 1MB blocks).
4. This ensures that the server does not need to allocate memory for the merged file on the fly; it acts as a pipe streaming block-by-block directly from the filesystem.
