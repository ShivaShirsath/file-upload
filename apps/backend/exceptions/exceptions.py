class DropboxError(Exception):
    """Base exception for all domain-specific errors."""
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class UserAlreadyExistsError(DropboxError):
    def __init__(self, message: str = "User with this email already exists"):
        super().__init__(message, status_code=409)


class InvalidCredentialsError(DropboxError):
    def __init__(self, message: str = "Invalid email or password"):
        super().__init__(message, status_code=401)


class UnauthorizedError(DropboxError):
    def __init__(self, message: str = "Not authorized"):
        super().__init__(message, status_code=401)


class FolderNotFoundError(DropboxError):
    def __init__(self, message: str = "Folder not found"):
        super().__init__(message, status_code=404)


class FileNotFoundError(DropboxError):
    def __init__(self, message: str = "File not found"):
        super().__init__(message, status_code=404)


class SessionNotFoundError(DropboxError):
    def __init__(self, message: str = "Upload session not found"):
        super().__init__(message, status_code=404)


class ChunkUploadFailedError(DropboxError):
    def __init__(self, message: str = "Chunk upload failed"):
        super().__init__(message, status_code=400)


class FileConflictError(DropboxError):
    def __init__(self, message: str = "File conflict detected"):
        super().__init__(message, status_code=409)


class FileVersionMismatchError(DropboxError):
    def __init__(self, message: str = "File version mismatch"):
        super().__init__(message, status_code=409)
