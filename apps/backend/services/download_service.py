from typing import AsyncIterator, Tuple, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func
from sqlalchemy.future import select
from models.models import File, FileVersion, SyncEvent
from repositories.file_repository import FileRepository
from interfaces.storage_provider import StorageProvider
from services.local_storage_provider import LocalStorageProvider
from exceptions.exceptions import FileNotFoundError

class DownloadService:
    def __init__(self, storage_provider: StorageProvider = None):
        self.storage_provider = storage_provider or LocalStorageProvider()

    async def get_download_stream(
        self,
        db: AsyncSession,
        user_id: int,
        file_id: int,
        version_id: int | None = None
    ) -> Tuple[AsyncIterator[bytes], File, FileVersion]:
        # Fetch file
        file_obj = await FileRepository.get_file_by_id(db, file_id)
        if not file_obj or file_obj.user_id != user_id or file_obj.is_deleted:
            raise FileNotFoundError("File not found or is deleted")

        # Resolve version
        if version_id is not None:
            version_obj = await FileRepository.get_file_version_by_id(db, version_id)
            if not version_obj or version_obj.file_id != file_id:
                raise FileNotFoundError("Specified file version not found")
        else:
            if file_obj.current_version_id is None:
                raise FileNotFoundError("File version history is empty")
            version_obj = await FileRepository.get_file_version_by_id(db, file_obj.current_version_id)
            if not version_obj:
                raise FileNotFoundError("Current file version not found")

        # Get streaming generator
        stream = self.storage_provider.read_file_stream(version_obj.storage_path)
        return stream, file_obj, version_obj

    async def list_versions(
        self,
        db: AsyncSession,
        user_id: int,
        file_id: int
    ) -> List[FileVersion]:
        # Verify file access
        file_obj = await FileRepository.get_file_by_id(db, file_id)
        if not file_obj or file_obj.user_id != user_id or file_obj.is_deleted:
            raise FileNotFoundError("File not found")

        return await FileRepository.get_file_versions(db, file_id)

    async def restore_version(
        self,
        db: AsyncSession,
        user_id: int,
        file_id: int,
        version_id: int
    ) -> File:
        # Verify file access
        file_obj = await FileRepository.get_file_by_id(db, file_id)
        if not file_obj or file_obj.user_id != user_id or file_obj.is_deleted:
            raise FileNotFoundError("File not found")

        # Fetch version details
        version_obj = await FileRepository.get_file_version_by_id(db, version_id)
        if not version_obj or version_obj.file_id != file_id:
            raise FileNotFoundError("Specified file version not found")

        # Restore file parameters to target version
        file_obj.current_version_id = version_obj.id
        file_obj.checksum = version_obj.checksum
        file_obj.size = version_obj.size
        
        # Create SyncEvent for client catching up
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number)).where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0

        sync_event = SyncEvent(
            user_id=user_id,
            event_type="FILE_UPDATED",
            file_id=file_obj.id,
            version_id=version_obj.id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)
        await db.commit()
        await db.refresh(file_obj)

        # Broadcast update to websocket connections
        from services.sync_service import SyncService
        await SyncService.create_event(
            db, user_id=user_id, event_type="FILE_UPDATED", file_id=file_obj.id, version_id=version_obj.id
        )

        return file_obj

    async def delete_file(
        self,
        db: AsyncSession,
        user_id: int,
        file_id: int
    ) -> None:
        file_obj = await FileRepository.get_file_by_id(db, file_id)
        if not file_obj or file_obj.user_id != user_id or file_obj.is_deleted:
            raise FileNotFoundError("File not found")

        file_obj.is_deleted = True
        
        # Create SyncEvent
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number)).where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0

        sync_event = SyncEvent(
            user_id=user_id,
            event_type="FILE_DELETED",
            file_id=file_id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)
        await db.commit()

        # Broadcast update
        from services.sync_service import SyncService
        await SyncService.create_event(
            db, user_id=user_id, event_type="FILE_DELETED", file_id=file_id
        )

    async def rename_file(
        self,
        db: AsyncSession,
        user_id: int,
        file_id: int,
        new_name: str
    ) -> File:
        file_obj = await FileRepository.get_file_by_id(db, file_id)
        if not file_obj or file_obj.user_id != user_id or file_obj.is_deleted:
            raise FileNotFoundError("File not found")

        file_obj.name = new_name
        
        # Create SyncEvent
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number)).where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0

        sync_event = SyncEvent(
            user_id=user_id,
            event_type="FILE_UPDATED",
            file_id=file_id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)
        await db.commit()
        await db.refresh(file_obj)

        # Broadcast update
        from services.sync_service import SyncService
        await SyncService.create_event(
            db, user_id=user_id, event_type="FILE_UPDATED", file_id=file_id
        )

        return file_obj
