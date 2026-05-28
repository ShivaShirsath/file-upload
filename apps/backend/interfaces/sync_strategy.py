from abc import ABC, abstractmethod
from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from models.models import SyncEvent

class SyncStrategy(ABC):
    @abstractmethod
    async def get_pending_events(
        self,
        db: AsyncSession,
        user_id: int,
        client_device_id: int,
        client_last_sequence: int
    ) -> List[SyncEvent]:
        """
        Computes and retrieves the list of synchronization events that the client device
        needs to apply to catch up with the server state.
        """
        pass
