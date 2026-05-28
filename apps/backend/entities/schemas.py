from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field

# User Schemas
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: EmailStr
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

# Device Schemas
class DeviceRegister(BaseModel):
    name: str
    device_token: str

class DeviceResponse(BaseModel):
    id: int
    name: str
    device_token: str
    last_synced_at: datetime

    class Config:
        from_attributes = True

# Folder Schemas
class FolderCreate(BaseModel):
    name: str
    parent_id: Optional[int] = None

class FolderRename(BaseModel):
    name: str

class FolderResponse(BaseModel):
    id: int
    name: str
    parent_id: Optional[int]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# File Schemas
class FileResponse(BaseModel):
    id: int
    name: str
    folder_id: Optional[int]
    size: int
    mime_type: str
    checksum: str
    current_version_id: Optional[int]
    is_deleted: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class FileVersionResponse(BaseModel):
    id: int
    file_id: int
    version_number: int
    checksum: str
    size: int
    created_at: datetime

    class Config:
        from_attributes = True

# FolderTree Node
class FolderTreeNode(BaseModel):
    id: int
    name: str
    parent_id: Optional[int]
    subfolders: List["FolderTreeNode"] = []
    files: List[FileResponse] = []

    class Config:
        from_attributes = True

# Upload Sessions
class UploadInit(BaseModel):
    file_name: str
    folder_id: Optional[int] = None
    total_size: int
    total_chunks: int
    chunk_size: int
    checksum: str

class UploadInitResponse(BaseModel):
    session_id: str
    total_chunks: int
    chunk_size: int
    uploaded_chunks: List[int]

# Sync Schemas
class SyncEventResponse(BaseModel):
    id: int
    event_type: str
    file_id: Optional[int] = None
    folder_id: Optional[int] = None
    version_id: Optional[int] = None
    sequence_number: int
    created_at: datetime
    file: Optional[FileResponse] = None
    folder: Optional[FolderResponse] = None

    class Config:
        from_attributes = True

class SyncRequest(BaseModel):
    device_token: str
    last_sequence_number: int
