import os
from typing import AsyncIterator
import anyio
from config import settings
from interfaces.storage_provider import StorageProvider

class LocalStorageProvider(StorageProvider):
    def __init__(self):
        # Ensure directories exist
        os.makedirs(settings.STORAGE_DIR, exist_ok=True)
        os.makedirs(settings.CHUNKS_DIR, exist_ok=True)
        os.makedirs(settings.MERGED_DIR, exist_ok=True)
        os.makedirs(settings.VERSIONS_DIR, exist_ok=True)

    async def save_chunk(self, chunk_checksum: str, data: bytes) -> str:
        # Content addressable chunks
        path = os.path.join(settings.CHUNKS_DIR, chunk_checksum)
        if not os.path.exists(path):
            async with await anyio.open_file(path, "wb") as f:
                await f.write(data)
        return path

    async def get_chunk(self, chunk_checksum: str) -> bytes:
        path = os.path.join(settings.CHUNKS_DIR, chunk_checksum)
        if not os.path.exists(path):
            raise FileNotFoundError(f"Chunk {chunk_checksum} not found")
        async with await anyio.open_file(path, "rb") as f:
            return await f.read()

    async def chunk_exists(self, chunk_checksum: str) -> bool:
        path = os.path.join(settings.CHUNKS_DIR, chunk_checksum)
        return os.path.exists(path)

    async def merge_chunks(self, chunk_storage_paths: list[str], target_checksum: str) -> str:
        # Target path in versions folder
        target_path = os.path.join(settings.VERSIONS_DIR, f"{target_checksum}")
        
        async with await anyio.open_file(target_path, "wb") as dest:
            for path in chunk_storage_paths:
                if not os.path.exists(path):
                    raise FileNotFoundError(f"Source chunk file {path} not found during merge")
                async with await anyio.open_file(path, "rb") as src:
                    # Stream in 1MB chunks to avoid memory spikes
                    while True:
                        data = await src.read(1024 * 1024)
                        if not data:
                            break
                        await dest.write(data)
        return target_path

    async def read_file_stream(self, file_storage_path: str) -> AsyncIterator[bytes]:
        if not os.path.exists(file_storage_path):
            raise FileNotFoundError(f"File at {file_storage_path} not found")
        
        async with await anyio.open_file(file_storage_path, "rb") as f:
            # Yield in 1MB chunks
            while True:
                data = await f.read(1024 * 1024)
                if not data:
                    break
                yield data

    async def delete_file(self, file_storage_path: str) -> None:
        if os.path.exists(file_storage_path):
            os.remove(file_storage_path)
