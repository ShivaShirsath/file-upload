from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from models.models import File, FileVersion, FileChunk, UploadSession

class FileRepository:
    @staticmethod
    async def get_file_by_id(db: AsyncSession, file_id: int) -> Optional[File]:
        result = await db.execute(
            select(File)
            .where(File.id == file_id)
        )
        return result.scalars().first()

    @staticmethod
    async def get_file_by_name_and_folder(
        db: AsyncSession,
        name: str,
        folder_id: Optional[int],
        user_id: int
    ) -> Optional[File]:
        query = select(File).where(
            File.name == name,
            File.folder_id == folder_id,
            File.user_id == user_id,
            File.is_deleted == False
        )
        result = await db.execute(query)
        return result.scalars().first()

    @staticmethod
    async def get_user_files(db: AsyncSession, user_id: int, folder_id: Optional[int] = None) -> List[File]:
        query = select(File).where(
            File.user_id == user_id,
            File.folder_id == folder_id,
            File.is_deleted == False
        )
        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def create_file(db: AsyncSession, file: File) -> File:
        db.add(file)
        await db.flush()
        return file

    @staticmethod
    async def get_file_versions(db: AsyncSession, file_id: int) -> List[FileVersion]:
        result = await db.execute(
            select(FileVersion)
            .where(FileVersion.file_id == file_id)
            .order_by(FileVersion.version_number.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_file_version_by_id(db: AsyncSession, version_id: int) -> Optional[FileVersion]:
        result = await db.execute(
            select(FileVersion).where(FileVersion.id == version_id)
        )
        return result.scalars().first()

    @staticmethod
    async def create_file_version(db: AsyncSession, version: FileVersion) -> FileVersion:
        db.add(version)
        await db.flush()
        return version

    @staticmethod
    async def create_file_chunk(db: AsyncSession, chunk: FileChunk) -> FileChunk:
        db.add(chunk)
        await db.flush()
        return chunk

    @staticmethod
    async def get_chunk_by_checksum(db: AsyncSession, checksum: str) -> Optional[FileChunk]:
        # Fetch any chunk with this checksum to find its storage path (for deduplication)
        result = await db.execute(
            select(FileChunk)
            .where(FileChunk.checksum == checksum)
            .limit(1)
        )
        return result.scalars().first()

    @staticmethod
    async def create_upload_session(db: AsyncSession, session: UploadSession) -> UploadSession:
        db.add(session)
        await db.flush()
        return session

    @staticmethod
    async def get_upload_session(db: AsyncSession, session_id: str) -> Optional[UploadSession]:
        result = await db.execute(
            select(UploadSession).where(UploadSession.id == session_id)
        )
        return result.scalars().first()

    @staticmethod
    async def delete_upload_session(db: AsyncSession, session: UploadSession) -> None:
        await db.delete(session)
        await db.flush()
