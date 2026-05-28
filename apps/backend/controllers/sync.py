from typing import List
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from database.session import get_db
from controllers.auth import get_current_user
from utils.security import decode_access_token
from repositories.user_repository import UserRepository
from models.models import User, Device
from entities.schemas import DeviceRegister, DeviceResponse, SyncRequest, SyncEventResponse, FileResponse, FolderResponse
from services.sync_service import SyncService
from websocket_manager.connection_manager import manager
from repositories.file_repository import FileRepository
from repositories.folder_repository import FolderRepository

router = APIRouter(prefix="/sync", tags=["Sync Engine"])
sync_service = SyncService()

@router.post("/devices", response_model=DeviceResponse)
async def register_device(
    device_in: DeviceRegister,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await sync_service.register_device(
        db, current_user.id, device_in.device_token, device_in.name
    )

@router.post("/events", response_model=List[SyncEventResponse])
async def get_sync_events(
    sync_req: SyncRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    events = await sync_service.get_catchup_events(
        db, current_user.id, sync_req.device_token, sync_req.last_sequence_number
    )
    
    # Enrich events with file and folder details if applicable
    enriched_events = []
    for event in events:
        event_dict = {
            "id": event.id,
            "event_type": event.event_type,
            "file_id": event.file_id,
            "folder_id": event.folder_id,
            "version_id": event.version_id,
            "sequence_number": event.sequence_number,
            "created_at": event.created_at,
            "file": None,
            "folder": None
        }
        
        if event.file_id:
            file_obj = await FileRepository.get_file_by_id(db, event.file_id)
            if file_obj:
                event_dict["file"] = FileResponse.from_orm(file_obj)
        if event.folder_id and event.event_type != "FOLDER_DELETED":
            folder_obj = await FolderRepository.get_by_id(db, event.folder_id)
            if folder_obj:
                event_dict["folder"] = FolderResponse.from_orm(folder_obj)
                
        enriched_events.append(event_dict)
        
    return enriched_events

@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    db: AsyncSession = Depends(get_db)
):
    # Authenticate socket connection
    payload = decode_access_token(token)
    user_id_str = payload.get("sub")
    if not user_id_str:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
        
    try:
        user_id = int(user_id_str)
    except ValueError:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    user = await UserRepository.get_by_id(db, user_id)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    # Accept connection and add to connection manager
    await manager.connect(user_id, websocket)
    
    try:
        # Loop for handling incoming messages from client
        while True:
            data = await websocket.receive_json()
            # Handle client heartbeats or custom events
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(user_id, websocket)
    except Exception:
        manager.disconnect(user_id, websocket)
