from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from config import settings
from interfaces.sync_strategy import SyncStrategy
from models.models import SyncEvent, Device, File, Folder
from entities.schemas import SyncEventResponse, FileResponse, FolderResponse
from websocket_manager.connection_manager import manager

class LogBasedSyncStrategy(SyncStrategy):
    async def get_pending_events(
        self,
        db: AsyncSession,
        user_id: int,
        client_device_id: int,
        client_last_sequence: int
    ) -> List[SyncEvent]:
        # Fetch events since client_last_sequence
        query = (
            select(SyncEvent)
            .where(
                SyncEvent.user_id == user_id,
                SyncEvent.sequence_number > client_last_sequence
            )
            .order_by(SyncEvent.sequence_number.asc())
        )
        result = await db.execute(query)
        return list(result.scalars().all())


class SyncService:
    def __init__(self, strategy: SyncStrategy = None):
        self.strategy = strategy or LogBasedSyncStrategy()

    async def register_device(
        self,
        db: AsyncSession,
        user_id: int,
        device_token: str,
        name: str
    ) -> Device:
        # Check if device token already exists
        result = await db.execute(
            select(Device).where(Device.device_token == device_token)
        )
        device = result.scalars().first()

        if device:
            # Update name and user if needed, and last_synced_at
            device.name = name
            device.user_id = user_id
            device.last_synced_at = func.now()
        else:
            device = Device(
                user_id=user_id,
                name=name,
                device_token=device_token,
                last_synced_at=func.now()
            )
            db.add(device)
            
        await db.commit()
        await db.refresh(device)
        return device

    async def get_catchup_events(
        self,
        db: AsyncSession,
        user_id: int,
        device_token: str,
        last_sequence: int
    ) -> List[SyncEvent]:
        # Verify device
        device_result = await db.execute(
            select(Device).where(Device.device_token == device_token)
        )
        device = device_result.scalars().first()
        device_id = device.id if device else 0

        return await self.strategy.get_pending_events(db, user_id, device_id, last_sequence)

    @staticmethod
    async def create_event(
        db: AsyncSession,
        user_id: int,
        event_type: str,
        file_id: Optional[int] = None,
        folder_id: Optional[int] = None,
        version_id: Optional[int] = None,
        device_id: Optional[int] = None
    ) -> SyncEvent:
        # Calculate next sequence number
        seq_result = await db.execute(
            select(func.max(SyncEvent.sequence_number)).where(SyncEvent.user_id == user_id)
        )
        max_seq = seq_result.scalar() or 0
        
        event = SyncEvent(
            user_id=user_id,
            device_id=device_id,
            event_type=event_type,
            file_id=file_id,
            folder_id=folder_id,
            version_id=version_id,
            sequence_number=max_seq + 1
        )
        db.add(event)
        await db.commit()
        await db.refresh(event)

        # Build payload for WebSocket broadcast
        payload = {
            "type": "sync_event",
            "event": {
                "id": event.id,
                "event_type": event.event_type,
                "file_id": event.file_id,
                "folder_id": event.folder_id,
                "version_id": event.version_id,
                "sequence_number": event.sequence_number,
                "created_at": event.created_at.isoformat()
            }
        }
        
        # Broadcast to all connected sockets of the user
        await manager.broadcast_to_user(user_id, payload)
        return event
