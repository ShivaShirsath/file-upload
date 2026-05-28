import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database.session import Base, engine
from exceptions.handlers import register_exception_handlers
from controllers import auth, files, folders, sync

# Initialize FastAPI app
app = FastAPI(
    title="Dropbox-Style File Sync Platform Backend",
    description="LLD-oriented backend API for a Dropbox clone supporting chunked uploads, versioning, sync, and WebSockets.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For development convenience. Can be restricted to specific localhost ports.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register custom exception handlers mapping domain errors to HTTP responses
register_exception_handlers(app)

# Include API routers
app.include_router(auth.router)
app.include_router(files.router)
app.include_router(folders.router)
app.include_router(sync.router)

@app.on_event("startup")
async def startup():
    # Dynamically create database schema tables on start for ease of setup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

@app.get("/")
async def root():
    return {
        "status": "healthy",
        "service": "Dropbox Clone Sync Platform Backend",
        "documentation": "/docs"
    }
