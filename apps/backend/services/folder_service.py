from typing import Optional, List, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func
from sqlalchemy.future import select
from models.models import Folder, File, SyncEvent
from repositories.folder_repository import FolderRepository
from repositories.file_repository import FileRepository
from entities.schemas import FolderTreeNode, FolderResponse, FileResponse
from exceptions.exceptions import FolderNotFoundError, FileConflictError

class FolderService:
    @staticmethod
    async def create_folder(
        db: AsyncSession,
        user_id: int,
        name: str,
        parent_id: Optional[int]
    ) -> Folder:
        # If parent_id is provided, verify it exists and belongs to the user
        if parent_id is not None:
            parent = await FolderRepository.get_by_id(db, parent_id)
            if not parent or parent.user_id != user_id:
                raise FolderNotFoundError("Parent folder not found")

        # Check for duplicates under same parent
        existing = await FolderRepository.get_folder_by_name_and_parent(
            db, name, parent_id, user_id
        )
        if existing:
            raise FileConflictError("A folder with this name already exists in the target directory")

        new_folder = Folder(
            name=name,
            parent_id=parent_id,
            user_id=user_id
        )
        await FolderRepository.create_folder(db, new_folder)

        # Create SyncEvent
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number))
            .where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0

        sync_event = SyncEvent(
            user_id=user_id,
            event_type="FOLDER_CREATED",
            folder_id=new_folder.id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)
        await db.commit()
        await db.refresh(new_folder)
        return new_folder

    @staticmethod
    async def get_folder_tree(db: AsyncSession, user_id: int) -> List[FolderTreeNode]:
        # Fetch all user folders
        folder_result = await db.execute(
            select(Folder).where(Folder.user_id == user_id)
        )
        folders = list(folder_result.scalars().all())

        # Fetch all active user files
        file_result = await db.execute(
            select(File).where(File.user_id == user_id, File.is_deleted == False)
        )
        files = list(file_result.scalars().all())

        # Map folders by parent_id
        folders_by_parent: Dict[Optional[int], List[Folder]] = {}
        for folder in folders:
            folders_by_parent.setdefault(folder.parent_id, []).append(folder)

        # Map files by folder_id
        files_by_folder: Dict[Optional[int], List[File]] = {}
        for file in files:
            files_by_folder.setdefault(file.folder_id, []).append(file)

        # Recursive helper to build tree nodes
        def build_node(folder: Folder) -> FolderTreeNode:
            subfolders_models = folders_by_parent.get(folder.id, [])
            subfolder_nodes = [build_node(sf) for sf in subfolders_models]
            
            file_models = files_by_folder.get(folder.id, [])
            file_dtos = [FileResponse.from_orm(f) for f in file_models]

            return FolderTreeNode(
                id=folder.id,
                name=folder.name,
                parent_id=folder.parent_id,
                subfolders=subfolder_nodes,
                files=file_dtos
            )

        # Root level items (parent_id = None)
        root_nodes: List[FolderTreeNode] = []
        
        # Add root folders
        root_folders = folders_by_parent.get(None, [])
        for rf in root_folders:
            root_nodes.append(build_node(rf))

        # Add root files (not in any folder)
        root_files = files_by_folder.get(None, [])
        root_files_dtos = [FileResponse.from_orm(f) for f in root_files]
        
        # We can return a wrapping structure or folder list. We'll return the list of root folder nodes.
        # To make UI rendering easy, we will return root nodes as folders, and also support fetching root files.
        # Let's return a list containing all root elements.
        return root_nodes

    @staticmethod
    async def get_root_files(db: AsyncSession, user_id: int) -> List[FileResponse]:
        query = select(File).where(
            File.user_id == user_id,
            File.folder_id == None,
            File.is_deleted == False
        )
        result = await db.execute(query)
        return [FileResponse.from_orm(f) for f in result.scalars().all()]

    @staticmethod
    async def rename_folder(db: AsyncSession, user_id: int, folder_id: int, new_name: str) -> Folder:
        folder = await FolderRepository.get_by_id(db, folder_id)
        if not folder or folder.user_id != user_id:
            raise FolderNotFoundError()

        # Check siblings for duplicate name
        existing = await FolderRepository.get_folder_by_name_and_parent(
            db, new_name, folder.parent_id, user_id
        )
        if existing and existing.id != folder_id:
            raise FileConflictError("A folder with this name already exists in this directory")

        folder.name = new_name
        
        # Create SyncEvent
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number))
            .where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0

        sync_event = SyncEvent(
            user_id=user_id,
            event_type="FOLDER_UPDATED",
            folder_id=folder.id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)
        await db.commit()
        await db.refresh(folder)
        return folder

    @staticmethod
    async def delete_folder(db: AsyncSession, user_id: int, folder_id: int) -> None:
        folder = await FolderRepository.get_by_id(db, folder_id)
        if not folder or folder.user_id != user_id:
            raise FolderNotFoundError()

        # We will do recursive deletion.
        # First, mark all nested files as deleted, and delete folder records.
        # Let's implement recursive marking.
        async def mark_folder_contents_deleted(fid: int):
            # Mark files as deleted
            files_result = await db.execute(
                select(File).where(File.folder_id == fid, File.is_deleted == False)
            )
            for file in files_result.scalars().all():
                file.is_deleted = True
                
            # Recurse children folders
            subfolders_result = await db.execute(
                select(Folder).where(Folder.parent_id == fid)
            )
            for sf in subfolders_result.scalars().all():
                await mark_folder_contents_deleted(sf.id)

        await mark_folder_contents_deleted(folder_id)
        await FolderRepository.delete_folder(db, folder)

        # Create SyncEvent
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number))
            .where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0

        sync_event = SyncEvent(
            user_id=user_id,
            event_type="FOLDER_DELETED",
            folder_id=folder_id,
            sequence_number=max_seq + 1
        )
        db.add(sync_event)
        await db.commit()
