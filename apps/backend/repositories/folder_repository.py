from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from models.models import Folder

class FolderRepository:
    @staticmethod
    async def get_by_id(db: AsyncSession, folder_id: int) -> Optional[Folder]:
        result = await db.execute(select(Folder).where(Folder.id == folder_id))
        return result.scalars().first()

    @staticmethod
    async def get_user_folders(db: AsyncSession, user_id: int, parent_id: Optional[int] = None) -> List[Folder]:
        query = select(Folder).where(
            Folder.user_id == user_id,
            Folder.parent_id == parent_id
        )
        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def get_folder_by_name_and_parent(
        db: AsyncSession,
        name: str,
        parent_id: Optional[int],
        user_id: int
    ) -> Optional[Folder]:
        query = select(Folder).where(
            Folder.name == name,
            Folder.parent_id == parent_id,
            Folder.user_id == user_id
        )
        result = await db.execute(query)
        return result.scalars().first()

    @staticmethod
    async def create_folder(db: AsyncSession, folder: Folder) -> Folder:
        db.add(folder)
        await db.flush()
        return folder

    @staticmethod
    async def delete_folder(db: AsyncSession, folder: Folder) -> None:
        await db.delete(folder)
        await db.flush()
