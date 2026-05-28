import { api } from './api';
import { useStore } from '../store/useStore';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks

async function calculateBufferHash(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function readFileSlice(file: File, start: number, end: number): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file slice as ArrayBuffer'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file.slice(start, end));
  });
}

export async function uploadFile(
  file: File,
  folderId: number | null,
  clientDeviceName: string = 'Web Browser'
): Promise<void> {
  const store = useStore.getState();
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  
  // 1. Calculate chunk checksums and aggregate checksum (avoid loading whole file to RAM)
  const chunkChecksums: string[] = [];
  const chunkBuffers: ArrayBuffer[] = []; // keep only one chunk in memory at a time during iteration

  for (let idx = 0; idx < totalChunks; idx++) {
    const start = idx * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const buffer = await readFileSlice(file, start, end);
    const checksum = await calculateBufferHash(buffer);
    chunkChecksums.push(checksum);
  }

  // File overall hash is computed as the SHA-256 of the concatenated chunk hashes
  const concatenatedHashes = new TextEncoder().encode(chunkChecksums.join(''));
  const overallChecksum = await calculateBufferHash(concatenatedHashes);

  // 2. Initialize upload session with backend
  const initRes = await api.folders.create ? 
    await api.request('/files/upload/init', {
      method: 'POST',
      body: JSON.stringify({
        file_name: file.name,
        folder_id: folderId,
        total_size: file.size,
        total_chunks: totalChunks,
        chunk_size: CHUNK_SIZE,
        checksum: overallChecksum
      })
    }) : null;

  if (!initRes) {
    throw new Error('Upload initialization failed');
  }

  const { session_id: sessionId, uploaded_chunks: uploadedChunks } = initRes;
  const uploadedSet = new Set<number>(uploadedChunks);

  // Add upload task to Zustand store progress bar
  store.addUpload({
    sessionId,
    fileName: file.name,
    progress: (uploadedChunks.length / totalChunks) * 100,
    status: 'uploading',
    totalChunks,
    uploadedChunksCount: uploadedChunks.length
  });

  // 3. Upload missing chunks
  let successfullyUploaded = uploadedChunks.length;

  for (let idx = 0; idx < totalChunks; idx++) {
    if (uploadedSet.has(idx)) {
      continue;
    }

    const start = idx * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const buffer = await readFileSlice(file, start, end);
    const blob = new Blob([buffer], { type: 'application/octet-stream' });

    const formData = new FormData();
    formData.append('chunk', blob, `${idx}`);
    formData.append('session_id', sessionId);
    formData.append('chunk_index', idx.toString());
    formData.append('checksum', chunkChecksums[idx]);

    // Send chunk
    const token = localStorage.getItem('token') || '';
    const res = await fetch(`${api.baseUrl}/files/upload/chunk`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    if (!res.ok) {
      store.updateUploadProgress(sessionId, (successfullyUploaded / totalChunks) * 100, 'failed');
      throw new Error(`Failed to upload chunk ${idx}`);
    }

    successfullyUploaded++;
    store.updateUploadProgress(
      sessionId,
      (successfullyUploaded / totalChunks) * 100,
      'uploading',
      successfullyUploaded
    );
  }

  // 4. Finalize session (instruct backend to merge chunks)
  store.updateUploadProgress(sessionId, 100, 'assembling');

  const completeFormData = new FormData();
  completeFormData.append('session_id', sessionId);
  completeFormData.append('client_device_name', clientDeviceName);

  const completeToken = localStorage.getItem('token') || '';
  const completeRes = await fetch(`${api.baseUrl}/files/upload/complete`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${completeToken}`
    },
    body: completeFormData
  });

  if (!completeRes.ok) {
    store.updateUploadProgress(sessionId, 100, 'failed');
    throw new Error('File assembly failed on server');
  }

  store.updateUploadProgress(sessionId, 100, 'completed');
  
  // Wait a moment, then remove from progress bar
  setTimeout(() => {
    store.removeUpload(sessionId);
  }, 3000);
}
