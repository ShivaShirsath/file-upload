from typing import List, Optional
from fastapi import APIRouter, Depends, UploadFile, File as FastAPIFile, Form, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from database.session import get_db
from controllers.auth import get_current_user
from models.models import User
from entities.schemas import (
    UploadInit, UploadInitResponse, FileResponse, FileVersionResponse
)
from services.upload_service import UploadService
from services.download_service import DownloadService

router = APIRouter(prefix="/files", tags=["Files & Uploads"])
upload_service = UploadService()
download_service = DownloadService()

@router.post("/upload/init", response_model=UploadInitResponse)
async def initialize_upload(
    upload_in: UploadInit,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    session = await upload_service.initialize_session(
        db=db,
        user_id=current_user.id,
        file_name=upload_in.file_name,
        folder_id=upload_in.folder_id,
        total_size=upload_in.total_size,
        total_chunks=upload_in.total_chunks,
        chunk_size=upload_in.chunk_size,
        checksum=upload_in.checksum
    )
    
    # Fetch already uploaded chunks (helps with resume support)
    uploaded = await upload_service.get_uploaded_chunks(session.id)
    
    return UploadInitResponse(
        session_id=session.id,
        total_chunks=session.total_chunks,
        chunk_size=session.chunk_size,
        uploaded_chunks=uploaded
    )

@router.post("/upload/chunk", status_code=status.HTTP_200_OK)
async def upload_chunk(
    chunk: UploadFile = FastAPIFile(...),
    session_id: str = Form(...),
    chunk_index: int = Form(...),
    checksum: str = Form(...),
    current_user: User = Depends(get_current_user), # verify token
    db: AsyncSession = Depends(get_db)
):
    chunk_data = await chunk.read()
    await upload_service.upload_chunk(
        db=db,
        session_id=session_id,
        chunk_index=chunk_index,
        chunk_data=chunk_data,
        chunk_checksum=checksum
    )
    return {"status": "success", "chunk_index": chunk_index}

@router.post("/upload/complete", response_model=FileResponse)
async def complete_upload(
    session_id: str = Form(...),
    client_device_name: str = Form("Web Application"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    file_obj = await upload_service.finalize_session(
        db=db,
        session_id=session_id,
        client_device_name=client_device_name
    )
    return FileResponse.from_orm(file_obj)

@router.get("/{file_id}/download")
async def download_file(
    file_id: int,
    version_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stream, file_obj, version_obj = await download_service.get_download_stream(
        db=db,
        user_id=current_user.id,
        file_id=file_id,
        version_id=version_id
    )
    
    # Return as streaming response
    return StreamingResponse(
        stream,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{file_obj.name}"',
            "Content-Length": str(version_obj.size)
        }
    )

@router.get("/{file_id}/versions", response_model=List[FileVersionResponse])
async def list_versions(
    file_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await download_service.list_versions(db, current_user.id, file_id)

@router.post("/{file_id}/restore/{version_id}", response_model=FileResponse)
async def restore_version(
    file_id: int,
    version_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await download_service.restore_version(db, current_user.id, file_id, version_id)

@router.delete("/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_file(
    file_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await download_service.delete_file(db, current_user.id, file_id)
    return None

from entities.schemas import FolderRename
@router.put("/{file_id}/rename", response_model=FileResponse)
async def rename_file(
    file_id: int,
    file_in: FolderRename,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await download_service.rename_file(db, current_user.id, file_id, file_in.name)
