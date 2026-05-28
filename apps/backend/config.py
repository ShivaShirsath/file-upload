import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/dropbox"
    SECRET_KEY: str = "supersecretkeyforlocaltestingdropboxplatform2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    STORAGE_DIR: str = "/Users/shiva/Desktop/Training/dropbox/storage"
    CHUNKS_DIR: str = "/Users/shiva/Desktop/Training/dropbox/storage/chunks"
    MERGED_DIR: str = "/Users/shiva/Desktop/Training/dropbox/storage/merged"
    VERSIONS_DIR: str = "/Users/shiva/Desktop/Training/dropbox/storage/versions"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

settings = Settings()
