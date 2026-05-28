from abc import ABC, abstractmethod
from typing import AsyncIterator

class StorageProvider(ABC):
    @abstractmethod
    async def save_chunk(self, chunk_checksum: str, data: bytes) -> str:
        """Saves a single file chunk and returns the physical storage path."""
        pass

    @abstractmethod
    async def get_chunk(self, chunk_checksum: str) -> bytes:
        """Retrieves a single file chunk by its checksum hash."""
        pass

    @abstractmethod
    async def chunk_exists(self, chunk_checksum: str) -> bool:
        """Checks if a chunk with this checksum already exists in storage."""
        pass

    @abstractmethod
    async def merge_chunks(self, chunk_storage_paths: list[str], target_checksum: str) -> str:
        """
        Merges list of chunks in order into a single final file.
        Returns the physical storage path of the merged file.
        """
        pass

    @abstractmethod
    async def read_file_stream(self, file_storage_path: str) -> AsyncIterator[bytes]:
        """Reads a file as an async binary chunk stream for downloading."""
        pass

    @abstractmethod
    async def delete_file(self, file_storage_path: str) -> None:
        """Deletes a file from storage."""
        pass
