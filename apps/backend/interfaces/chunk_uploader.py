from abc import ABC, abstractmethod
from sqlalchemy.ext.asyncio import AsyncSession
from models.models import UploadSession, FileChunk, File

class ChunkUploader(ABC):
    @abstractmethod
    async def initialize_session(
        self,
        db: AsyncSession,
        user_id: int,
        file_name: str,
        folder_id: int | None,
        total_size: int,
        total_chunks: int,
        chunk_size: int,
        checksum: str
    ) -> UploadSession:
        """Initializes a multi-part chunked upload session."""
        pass

    @abstractmethod
    async def upload_chunk(
        self,
        db: AsyncSession,
        session_id: str,
        chunk_index: int,
        chunk_data: bytes,
        chunk_checksum: str
    ) -> bool:
        """Processes and saves an incoming chunk. Returns True if successful."""
        pass

    @abstractmethod
    async def finalize_session(
        self,
        db: AsyncSession,
        session_id: str,
        client_device_name: str
    ) -> File:
        """Validates all uploaded chunks, merges them, creates file records, and closes the session. Returns the created/updated File."""
        pass
