from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from database.session import get_db
from entities.schemas import FolderCreate, FolderResponse, FolderRename, FolderTreeNode, FileResponse
from controllers.auth import get_current_user
from models.models import User
from services.folder_service import FolderService

router = APIRouter(prefix="/folders", tags=["Folders"])

@router.post("", response_model=FolderResponse, status_code=status.HTTP_201_CREATED)
async def create_folder(
    folder_in: FolderCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await FolderService.create_folder(
        db, current_user.id, folder_in.name, folder_in.parent_id
    )

@router.get("/tree", response_model=List[FolderTreeNode])
async def get_folder_tree(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await FolderService.get_folder_tree(db, current_user.id)

@router.get("/root-files", response_model=List[FileResponse])
async def get_root_files(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await FolderService.get_root_files(db, current_user.id)

@router.put("/{folder_id}", response_model=FolderResponse)
async def rename_folder(
    folder_id: int,
    folder_in: FolderRename,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return await FolderService.rename_folder(db, current_user.id, folder_id, folder_in.name)

@router.delete("/{folder_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_folder(
    folder_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await FolderService.delete_folder(db, current_user.id, folder_id)
    return None
