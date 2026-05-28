import os
import uuid
import datetime
import shutil
import hashlib
from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from config import settings
from interfaces.chunk_uploader import ChunkUploader
from interfaces.storage_provider import StorageProvider
from interfaces.conflict_resolver import ConflictResolver
from repositories.file_repository import FileRepository
from repositories.folder_repository import FolderRepository
from models.models import UploadSession, File, FileVersion, FileChunk, SyncEvent
from exceptions.exceptions import SessionNotFoundError, ChunkUploadFailedError, FileConflictError
from services.local_storage_provider import LocalStorageProvider
from utils.hashing import compute_sha256

class RenameConflictResolver(ConflictResolver):
    async def resolve(
        self,
        db: AsyncSession,
        user_id: int,
        client_file_id: int,
        client_checksum: str,
        server_file_id: int,
        client_device_name: str
    ) -> tuple[File, bool]:
        # Rename the incoming upload to a conflict file name
        server_file = await FileRepository.get_file_by_id(db, server_file_id)
        if not server_file:
            raise FileConflictError("Server file not found during conflict resolution")

        # Split extension
        base_name, ext = os.path.splitext(server_file.name)
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H-%M-%S")
        conflict_name = f"{base_name} ({client_device_name}'s conflicted copy {timestamp}){ext}"

        # Create a new file entity for the conflicted copy
        conflict_file = File(
            name=conflict_name,
            folder_id=server_file.folder_id,
            user_id=user_id,
            size=0, # Will be set by finalized session
            mime_type=server_file.mime_type,
            checksum=client_checksum,
            current_version_id=None,
            is_deleted=False
        )
        await FileRepository.create_file(db, conflict_file)
        return conflict_file, True


class UploadService(ChunkUploader):
    def __init__(self, storage_provider: StorageProvider = None, conflict_resolver: ConflictResolver = None):
        self.storage_provider = storage_provider or LocalStorageProvider()
        self.conflict_resolver = conflict_resolver or RenameConflictResolver()

    async def initialize_session(
        self,
        db: AsyncSession,
        user_id: int,
        file_name: str,
        folder_id: Optional[int],
        total_size: int,
        total_chunks: int,
        chunk_size: int,
        checksum: str
    ) -> UploadSession:
        # Check folder exists if folder_id is provided
        if folder_id is not None:
            folder = await FolderRepository.get_by_id(db, folder_id)
            if not folder or folder.user_id != user_id:
                from exceptions.exceptions import FolderNotFoundError
                raise FolderNotFoundError()

        # Create unique session id
        session_id = str(uuid.uuid4())
        
        session = UploadSession(
            id=session_id,
            user_id=user_id,
            file_name=file_name,
            folder_id=folder_id,
            total_size=total_size,
            total_chunks=total_chunks,
            chunk_size=chunk_size,
            checksum=checksum,
            status="INITIATED"
        )
        
        # Create temp session folder
        session_dir = os.path.join(settings.CHUNKS_DIR, session_id)
        os.makedirs(session_dir, exist_ok=True)

        await FileRepository.create_upload_session(db, session)
        await db.commit()
        return session

    async def get_uploaded_chunks(self, session_id: str) -> List[int]:
        session_dir = os.path.join(settings.CHUNKS_DIR, session_id)
        if not os.path.exists(session_dir):
            return []
        try:
            return sorted([int(name) for name in os.listdir(session_dir) if name.isdigit()])
        except Exception:
            return []

    async def upload_chunk(
        self,
        db: AsyncSession,
        session_id: str,
        chunk_index: int,
        chunk_data: bytes,
        chunk_checksum: str
    ) -> bool:
        session = await FileRepository.get_upload_session(db, session_id)
        if not session:
            raise SessionNotFoundError()

        # Validate chunk hash
        computed_hash = hashlib.sha256(chunk_data).hexdigest()
        if computed_hash != chunk_checksum:
            raise ChunkUploadFailedError(f"Checksum mismatch for chunk {chunk_index}")

        # Save chunk file temporarily in the session folder
        session_dir = os.path.join(settings.CHUNKS_DIR, session_id)
        os.makedirs(session_dir, exist_ok=True)
        chunk_path = os.path.join(session_dir, str(chunk_index))
        
        with open(chunk_path, "wb") as f:
            f.write(chunk_data)

        session.status = "UPLOADING"
        await db.commit()
        return True

    async def finalize_session(
        self,
        db: AsyncSession,
        session_id: str,
        client_device_name: str
    ) -> str:
        session = await FileRepository.get_upload_session(db, session_id)
        if not session:
            raise SessionNotFoundError()

        session_dir = os.path.join(settings.CHUNKS_DIR, session_id)
        
        # Verify all chunks are uploaded
        uploaded_indexes = await self.get_uploaded_chunks(session_id)
        if len(uploaded_indexes) != session.total_chunks:
            raise ChunkUploadFailedError("Not all chunks have been uploaded")

        # 1. Deduplicate chunks & prepare global storage paths
        final_chunk_paths = []
        chunk_models_to_create = []

        # We will create file version first during database commit.
        # But we need chunk info. Let's record them.
        for idx in range(session.total_chunks):
            temp_path = os.path.join(session_dir, str(idx))
            
            # Read chunk bytes to compute/verify hash
            with open(temp_path, "rb") as f:
                chunk_data = f.read()
            chunk_hash = hashlib.sha256(chunk_data).hexdigest()

            # Check if chunk already exists globally (Deduplication)
            exists = await self.storage_provider.chunk_exists(chunk_hash)
            if exists:
                # Chunk is already present globally! We can delete the temporary chunk.
                os.remove(temp_path)
                # Find its path
                global_path = os.path.join(settings.CHUNKS_DIR, chunk_hash)
            else:
                # Move to global chunks directory
                global_path = await self.storage_provider.save_chunk(chunk_hash, chunk_data)
                os.remove(temp_path)

            final_chunk_paths.append(global_path)
            
            # Create a model representation
            chunk_models_to_create.append((idx, chunk_hash, len(chunk_data), global_path))

        # 2. Merge chunks into a final version file
        merged_file_path = await self.storage_provider.merge_chunks(
            final_chunk_paths, session.checksum
        )

        # 3. Handle File Creation / Versioning & Conflicts
        # Check if file already exists in folder
        existing_file = await FileRepository.get_file_by_name_and_folder(
            db, session.file_name, session.folder_id, session.user_id
        )

        target_file = None
        is_conflict = False

        if existing_file:
            # Check if database has been updated after this upload session was initiated
            # OR if checksum is already the same (no change needed)
            if existing_file.checksum == session.checksum:
                # Same checksum, no-op, just reuse existing file
                target_file = existing_file
            elif existing_file.updated_at > session.created_at:
                # Conflict detected! Resolve it.
                target_file, is_conflict = await self.conflict_resolver.resolve(
                    db,
                    user_id=session.user_id,
                    client_file_id=0,
                    client_checksum=session.checksum,
                    server_file_id=existing_file.id,
                    client_device_name=client_device_name
                )
            else:
                # Clean update, add new version
                target_file = existing_file
        else:
            # Create new file
            target_file = File(
                name=session.file_name,
                folder_id=session.folder_id,
                user_id=session.user_id,
                size=session.total_size,
                mime_type="application/octet-stream", # Default or detect if needed
                checksum=session.checksum,
                is_deleted=False
            )
            await FileRepository.create_file(db, target_file)

        # If it's a conflict or a new file, we write version 1.
        # If it's an update, we increment the version number.
        if target_file.current_version_id is None:
            version_num = 1
        else:
            # Get latest version number
            versions = await FileRepository.get_file_versions(db, target_file.id)
            version_num = versions[0].version_number + 1 if versions else 1

        # Create File Version
        file_version = FileVersion(
            file_id=target_file.id,
            version_number=version_num,
            checksum=session.checksum,
            size=session.total_size,
            storage_path=merged_file_path
        )
        await FileRepository.create_file_version(db, file_version)

        # Create Chunks associated with this Version
        for idx, hash_val, size, path in chunk_models_to_create:
            chunk_record = FileChunk(
                file_version_id=file_version.id,
                chunk_index=idx,
                checksum=hash_val,
                size=size,
                storage_path=path
            )
            await FileRepository.create_file_chunk(db, chunk_record)

        # Update File target references
        target_file.current_version_id = file_version.id
        target_file.size = session.total_size
        target_file.checksum = session.checksum
        target_file.updated_at = datetime.datetime.utcnow()

        # Update Session status
        session.status = "COMPLETED"

        # Create SyncEvent
        event_type = "FILE_CREATED" if version_num == 1 and not is_conflict else "FILE_UPDATED"
        if is_conflict:
            event_type = "FILE_CREATED" # Conflicting copy is a new file created

        # Calculate next sequence number for user
        from sqlalchemy import func
        from sqlalchemy.future import select
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number))
            .where(SyncEvent.user_id == session.user_id)
        )
        max_seq = seq_result.scalar() or 0
        
        sync_event = SyncEvent(
            user_id=session.user_id,
            event_type=event_type,
            file_id=target_file.id,
            version_id=file_version.id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)

        # Clean up temp folder
        if os.path.exists(session_dir):
            shutil.rmtree(session_dir)

        await db.commit()
        return target_file
