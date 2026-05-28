from abc import ABC, abstractmethod
from typing import Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from models.models import File, FileVersion

class ConflictResolver(ABC):
    @abstractmethod
    async def resolve(
        self,
        db: AsyncSession,
        user_id: int,
        client_file_id: int,
        client_checksum: str,
        server_file_id: int,
        client_device_name: str
    ) -> Tuple[File, bool]:
        """
        Resolves conflicts when a file update collides with an existing server version.
        Returns the resolved File object and a boolean flag indicating if a conflict file was created (renamed).
        """
        pass
